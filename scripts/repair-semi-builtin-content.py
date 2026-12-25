#!/usr/bin/env python3
"""Repair only the four hash-pinned built-in files affected by the semi rename.

Dry-run by default. Requires psycopg 3, the existing local properties file, and
S3 access. --apply requires a new, private --backup directory. Never uses this
mechanism for normal publishing or arbitrary package edits.
"""
from __future__ import annotations

import argparse
import copy
import datetime
import hashlib
import hmac
import io
import json
from pathlib import Path
import urllib.request
from urllib.parse import quote, urlparse
import uuid
import zipfile

ROOT = Path(__file__).resolve().parent.parent
POLICY = ROOT / 'server/skillhub-app/src/main/resources/builtin-skills/semi-package-corrections.json'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def fingerprint(files):
    return 'sha256:' + digest(''.join(f["file_path"] + ':' + f['sha256'] + '\n'
                                    for f in sorted(files, key=lambda f: f['file_path'])).encode())


def correct(data, rule):
    if digest(data) == rule['afterSha256']:
        return data
    if digest(data) != rule['beforeSha256']:
        raise ValueError('Unexpected content for ' + rule['path'])
    text = data.decode('utf-8')
    for old, new in rule['replacements']:
        text = text.replace(old, new)
    result = text.encode('utf-8')
    if digest(result) != rule['afterSha256']:
        raise ValueError('Correction checksum mismatch for ' + rule['path'])
    return result


class Environment:
    def __init__(self, path):
        self.props = {}
        for line in path.read_text(encoding='utf-8-sig').splitlines():
            if line.strip() and not line.lstrip().startswith('#') and '=' in line:
                key, value = line.split('=', 1)
                self.props[key.strip()] = value.strip()
        self.props.update({
            'skillhub.' + key.removeprefix('aiasset.'): value
            for key, value in self.props.items() if key.startswith('aiasset.storage.s3.')
        })

    def connect(self, readonly=True):
        import psycopg
        from psycopg.rows import dict_row
        p = self.props
        u = urlparse(p['spring.datasource.url'].removeprefix('jdbc:'))
        return psycopg.connect(host=u.hostname, port=u.port, dbname=u.path.lstrip('/'),
                               user=p['spring.datasource.username'], password=p['spring.datasource.password'],
                               row_factory=dict_row, connect_timeout=8,
                               options='-c statement_timeout=30000 -c lock_timeout=5000' +
                               (' -c default_transaction_read_only=on' if readonly else ''))

    def object(self, method, key, body=b'', content_type=None):
        # AWS SigV4, path-style S3; credentials stay in process and are never emitted.
        p = self.props
        prefix = 'skillhub.storage.s3.'
        url = p[prefix+'endpoint'].rstrip('/') + '/' + quote(p[prefix+'bucket'], safe='') + '/' + quote(key, safe='/')
        u = urlparse(url)
        now = datetime.datetime.now(datetime.timezone.utc)
        stamp, day = now.strftime('%Y%m%dT%H%M%SZ'), now.strftime('%Y%m%d')
        sha = digest(body)
        headers = {'host': u.netloc, 'x-amz-content-sha256': sha, 'x-amz-date': stamp}
        names = ';'.join(sorted(headers))
        canonical = ''.join(k + ':' + headers[k] + '\n' for k in sorted(headers))
        request = '\n'.join([method, u.path, '', canonical, names, sha])
        scope = day + '/' + p[prefix+'region'] + '/s3/aws4_request'
        signing = ('AWS4' + p[prefix+'secret-key']).encode()
        for value in (day, p[prefix+'region'], 's3', 'aws4_request'):
            signing = hmac.new(signing, value.encode(), hashlib.sha256).digest()
        signature = hmac.new(signing, ('AWS4-HMAC-SHA256\n' + stamp + '\n' + scope + '\n' + digest(request.encode())).encode(), hashlib.sha256).hexdigest()
        headers['Authorization'] = 'AWS4-HMAC-SHA256 Credential=' + p[prefix+'access-key'] + '/' + scope + ', SignedHeaders=' + names + ', Signature=' + signature
        if content_type:
            headers['Content-Type'] = content_type
        req = urllib.request.Request(url, data=body if method == 'PUT' else None, headers=headers, method=method)
        with urllib.request.urlopen(req, timeout=20) as response:
            return response.read(), dict(response.headers)


def load_plan(env, rules):
    plans = []
    coordinates = sorted({(r['slug'], r['version']) for r in rules})
    with env.connect() as conn:
        namespaces = conn.execute("SELECT slug FROM namespace WHERE type='GLOBAL'").fetchall()
        if namespaces != [{'slug': 'semi'}]:
            raise ValueError('Expected exactly one built-in namespace named semi; run V130 first')
        for slug, version in coordinates:
            row = conn.execute("""SELECT v.* FROM skill_version v JOIN skill s ON s.id=v.skill_id
                JOIN namespace n ON n.id=s.namespace_id WHERE n.slug='semi' AND n.type='GLOBAL'
                AND s.slug=%s AND v.version=%s""", (slug, version)).fetchone()
            if row is None:
                continue
            owner = conn.execute('SELECT owner_id FROM skill WHERE id=%s', (row['skill_id'],)).fetchone()['owner_id']
            if owner != 'builtin-skill-publisher':
                raise ValueError('Skill belongs to another owner: ' + slug)
            if row['status'] != 'PUBLISHED':
                raise ValueError('Expected published built-in version')
            refs = conn.execute('SELECT count(*) AS n FROM skill_suite_version_member WHERE skill_version_id=%s', (row['id'],)).fetchone()['n']
            refs += conn.execute('SELECT count(*) AS n FROM skill_suite_bundle_member_result WHERE skill_version_id=%s', (row['id'],)).fetchone()['n']
            if refs:
                raise ValueError('Version is bound to Suite/Bundle fingerprints; migrate those bindings before repair')
            files = conn.execute('SELECT * FROM skill_file WHERE version_id=%s ORDER BY id', (row['id'],)).fetchall()
            if len(files) != row['file_count'] or sum(f['file_size'] for f in files) != row['total_size']:
                raise ValueError('Inconsistent existing file inventory')
            content = {}
            for f in files:
                data, _ = env.object('GET', f['storage_key'])
                if digest(data) != f['sha256'] or len(data) != f['file_size']:
                    raise ValueError('Stored file differs from database: ' + f['file_path'])
                content[f['file_path']] = data
            key = f"packages/{row['skill_id']}/{row['id']}/bundle.zip"
            bundle, _ = env.object('GET', key)
            with zipfile.ZipFile(io.BytesIO(bundle)) as archive:
                if len(archive.namelist()) != len(content) or set(archive.namelist()) != set(content):
                    raise ValueError('Bundle inventory differs from files')
                if any(archive.read(name) != data for name, data in content.items()):
                    raise ValueError('Bundle bytes differ from files')
            selected = [r for r in rules if (r['slug'], r['version']) == (slug, version)]
            after = dict(content)
            for rule in selected:
                after[rule['path']] = correct(content[rule['path']], rule)
            if after == content:
                continue
            metadata = copy.deepcopy(row['parsed_metadata_json'])
            for rule in selected:
                if rule['path'] == 'SKILL.md':
                    for old, new in rule['replacements']:
                        metadata['body'] = metadata['body'].replace(old, new)
            new_files = copy.deepcopy(files)
            for f in new_files:
                f['sha256'], f['file_size'] = digest(after[f['file_path']]), len(after[f['file_path']])
            manifest = copy.deepcopy(row['manifest_json'])
            if {m['path'] for m in manifest} != set(after):
                raise ValueError('Unexpected package manifest')
            for m in manifest:
                m['size'] = len(after[m['path']])
            output = io.BytesIO()
            with zipfile.ZipFile(io.BytesIO(bundle)) as old_zip, zipfile.ZipFile(output, 'w') as new_zip:
                for info in old_zip.infolist():
                    new_zip.writestr(info, after[info.filename])
            plans.append(dict(slug=slug, before=row, files=files, new_files=new_files,
                              metadata=metadata, manifest=manifest, content=content, after=after,
                              bundle_key=key, bundle=bundle, new_bundle=output.getvalue()))
    return plans


def apply(env, plans, backup):
    from psycopg.types.json import Jsonb
    backup.mkdir(parents=True, exist_ok=False)
    operation = 'semi-content-' + str(uuid.uuid4())
    objects = []
    for plan in plans:
        for f in plan['files']:
            path = f['file_path']
            if plan['content'][path] != plan['after'][path]:
                objects.append((f['storage_key'], plan['content'][path], plan['after'][path], f['content_type']))
        objects.append((plan['bundle_key'], plan['bundle'], plan['new_bundle'], 'application/zip'))
    for i, (_, data, _, _) in enumerate(objects):
        (backup / f'{i}.bin').write_bytes(data)
    snapshot = {'operationId': operation, 'objects': [dict(key=k, backup=f'{i}.bin', beforeSha256=digest(b), afterSha256=digest(a), contentType=t)
                 for i, (k, b, a, t) in enumerate(objects)],
                'versions': [dict(version=p['before'], files=p['files']) for p in plans]}
    with env.connect() as conn:
        snapshot['notifications'] = conn.execute("SELECT * FROM notification WHERE body_json LIKE '%global%'").fetchall()
    (backup / 'snapshot.json').write_text(json.dumps(snapshot, indent=2, default=str), encoding='utf-8')
    journal = backup / 'journal.json'
    def record(state):
        journal.write_text(json.dumps({'operationId': operation, 'state': state}, indent=2), encoding='utf-8')
    record('BACKED_UP')
    touched = []
    commit_started = False
    try:
        with env.connect(False) as conn:
            # Briefly block concurrent readers/writers while S3 and relational projections change.
            conn.execute('LOCK TABLE skill, skill_version, skill_file IN ACCESS EXCLUSIVE MODE')
            for plan in plans:
                current = conn.execute('SELECT * FROM skill_version WHERE id=%s', (plan['before']['id'],)).fetchone()
                files = conn.execute('SELECT * FROM skill_file WHERE version_id=%s ORDER BY id', (current['id'],)).fetchall()
                if current != plan['before'] or files != plan['files']:
                    raise ValueError('Version changed after preflight')
                owner = conn.execute("SELECT s.owner_id,n.slug,n.type FROM skill s JOIN namespace n ON n.id=s.namespace_id WHERE s.id=%s", (current['skill_id'],)).fetchone()
                if owner != {'owner_id': 'builtin-skill-publisher', 'slug': 'semi', 'type': 'GLOBAL'}:
                    raise ValueError('Built-in ownership changed after preflight')
                refs = conn.execute('SELECT count(*) AS n FROM skill_suite_version_member WHERE skill_version_id=%s', (current['id'],)).fetchone()['n']
                refs += conn.execute('SELECT count(*) AS n FROM skill_suite_bundle_member_result WHERE skill_version_id=%s', (current['id'],)).fetchone()['n']
                if refs:
                    raise ValueError('Suite/Bundle fingerprint binding appeared after preflight')
            for key, before, after, content_type in objects:
                current, _ = env.object('GET', key)
                if current != before:
                    raise ValueError('Object changed after preflight: ' + key)
                touched.append((key, before, content_type))
                env.object('PUT', key, after, content_type)
                stored, _ = env.object('GET', key)
                if stored != after:
                    raise ValueError('Object write verification failed')
            for plan in plans:
                for f in plan['new_files']:
                    conn.execute('UPDATE skill_file SET file_size=%s,sha256=%s WHERE id=%s', (f['file_size'], f['sha256'], f['id']))
                conn.execute('UPDATE skill_version SET parsed_metadata_json=%s,manifest_json=%s,total_size=%s WHERE id=%s',
                             (Jsonb(plan['metadata']), Jsonb(plan['manifest']), sum(f['file_size'] for f in plan['new_files']), plan['before']['id']))
                detail = {'operationId': operation, 'reason': 'semi namespace content correction',
                          'beforeFingerprint': fingerprint(plan['files']), 'afterFingerprint': fingerprint(plan['new_files']),
                          'changedFiles': [f['file_path'] for f in plan['files'] if plan['content'][f['file_path']] != plan['after'][f['file_path']]]}
                conn.execute("""INSERT INTO audit_log (action,target_type,target_id,request_id,user_agent,detail_json,target_ref,result)
                    VALUES ('BUILTIN_NAMESPACE_CONTENT_CORRECTION','SKILL_VERSION',%s,%s,'repair-semi-builtin-content.py',%s,%s,'SUCCESS')""",
                             (plan['before']['id'], operation, Jsonb(detail), '@semi/' + plan['slug'] + '@' + plan['before']['version']))
            record('OBJECTS_VERIFIED_DATABASE_COMMIT_PENDING')
            commit_started = True
        record('COMMITTED')
    except BaseException:
        if commit_started:
            # A failed COMMIT can have an unknown server outcome. Never blindly restore objects.
            record('COMMIT_OUTCOME_REQUIRES_VERIFICATION')
            raise
        failed = []
        for key, before, content_type in reversed(touched):
            try:
                env.object('PUT', key, before, content_type)
                if env.object('GET', key)[0] != before:
                    failed.append(key)
            except Exception:
                failed.append(key)
        record('ROLLBACK_OBJECT_RESTORE_FAILED' if failed else 'ROLLED_BACK')
        raise
    return operation


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--properties', type=Path, default=ROOT / '.env.local.properties')
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--backup', type=Path)
    args = parser.parse_args()
    if args.apply and args.backup is None:
        parser.error('--apply requires --backup pointing to a new private directory')
    env = Environment(args.properties)
    rules = json.loads(POLICY.read_text(encoding='utf-8'))
    plans = load_plan(env, rules)
    print(json.dumps({'mode': 'apply' if args.apply else 'dry-run', 'versions':
        [{'slug': p['slug'], 'version': p['before']['version'], 'beforeFingerprint': fingerprint(p['files']),
          'afterFingerprint': fingerprint(p['new_files'])} for p in plans]}, indent=2))
    if args.apply and plans:
        print('Committed operation: ' + apply(env, plans, args.backup.resolve()))


if __name__ == '__main__':
    main()
