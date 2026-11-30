#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BUILDER="$REPO_ROOT/scripts/build-builtin-skills.py"

tmp="$(mktemp -d)"
cleanup() {
  rm -rf "$tmp"
}
trap cleanup EXIT

first="$tmp/first"
second="$tmp/second"

python3 "$BUILDER" --output "$first"
python3 "$BUILDER" --output "$second"

cmp "$first/artifacts.json" "$second/artifacts.json"

# The anonymous Agent bootstrap route and the installable helper Skill share
# one reviewed instruction body. The web copy exists only because its Docker
# build context is intentionally limited to web/.
cmp \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" \
  "$REPO_ROOT/web/src/docs/skill.md.template"
test -f "$REPO_ROOT/builtin-skills/skills/skillhub-cli/references/cli-operations.md"
grep -F 'npm install --global @astron-team/skillhub' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F 'version: 2.0.2' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F '另行确认移除这个已准确识别的启动器' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F '绝不直接删除可执行文件链接' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F '先不要执行全局安装或更新' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F '已安装但尚未加载' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" >/dev/null
grep -F 'skillhub sync pull --namespace team-a' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/references/cli-operations.md" >/dev/null
grep -F 'skillhub publish ./my-skill' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/references/cli-operations.md" >/dev/null
grep -F '`--dry-run` 会将包字节发送到所选注册中心' \
  "$REPO_ROOT/builtin-skills/skills/skillhub-cli/references/cli-operations.md" >/dev/null

# Keep the launcher takeover decision executable as a contract instead of only
# checking for isolated safety phrases. A connect request has three disjoint
# states; the non-first-party state must identify provenance and obtain a
# separate confirmation before the first permitted write.
python3 - "$REPO_ROOT/builtin-skills/skills/skillhub-cli/SKILL.md" <<'PY'
import sys
from pathlib import Path

guide = Path(sys.argv[1]).read_text(encoding="utf-8")
missing = guide.index("若命令不存在")
install = guide.index("npm install --global @astron-team/skillhub", missing)
existing = guide.index("若命令已存在")
verified = guide.index("只有解析后的包元数据证明")
foreign = guide.index("若包元数据证明属于其他所有者或软件包")
confirm = guide.index("只有用户另行确认移除", foreign)

assert missing < install < existing < verified < foreign < confirm
inspection = guide[existing:verified]
for required in ("shell 实际选择的准确命令", "跟随符号链接", "所有者", "包管理器或软件包"):
    assert required in inspection, required
for forbidden in ("npm install --global", "支持的卸载命令", "删除可执行文件链接"):
    assert forbidden not in inspection, forbidden
assert "解析后的包元数据证明" in guide[verified:foreign]
assert "安装包是 `@astron-team/skillhub`" in guide[verified:foreign]
assert "即使输出 `SkillHub CLI <version>`" in guide[foreign:confirm]

authorization = guide[guide.index("明确要求接入 SkillHub，授权"):]
assert "不授权移除其他 `skillhub` 启动器" in authorization
assert "移除启动器需要上述单独且针对准确目标的确认" in authorization
assert "若无法证明所有者或包来源，停止" in guide
PY

# The guide response stays constant-time: its request handler returns the
# startup-loaded template without network calls or directory traversal. The
# container entrypoint performs one local guide copy and no guide-time fetch.
python3 - \
  "$REPO_ROOT/web/vite.config.ts" \
  "$REPO_ROOT/web/docker-entrypoint.d/30-runtime-config.sh" <<'PY'
import sys
from pathlib import Path

vite = Path(sys.argv[1]).read_text(encoding="utf-8")
handler = vite[vite.index("configureServer(server)"):vite.index("export default defineConfig")]
assert "response.end(guideTemplate)" in handler
for forbidden in ("fetch(", "readFile", "readdir", "glob("):
    assert forbidden not in handler, forbidden

entrypoint = Path(sys.argv[2]).read_text(encoding="utf-8")
guide_setup = entrypoint[entrypoint.index("# The guide derives its registry"):]
assert guide_setup.count("\ncp ") == 1
for forbidden in ("curl ", "wget ", "find ", "envsubst"):
    assert forbidden not in guide_setup, forbidden
PY

runtime_manifest="$REPO_ROOT/server/skillhub-app/src/main/resources/builtin-skills/manifest.json"
python3 - "$first/artifacts.json" "$runtime_manifest" <<'PY'
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

import hashlib
import io
import zipfile

artifacts = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))["artifacts"]
runtime_items = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))["skills"]
corrections = json.loads(Path(sys.argv[2]).with_name("semi-package-corrections.json").read_text(encoding="utf-8"))
runtime_by_coordinate = {}
for item in runtime_items:
    coordinate = (item["slug"], item["version"])
    assert coordinate not in runtime_by_coordinate, coordinate
    runtime_by_coordinate[coordinate] = item

artifacts_by_coordinate = {
    (item["slug"], item["version"]): item for item in artifacts
}
runtime_coordinates = set(runtime_by_coordinate)
assert runtime_coordinates <= set(artifacts_by_coordinate)
assert all((rule["slug"], rule["version"]) in runtime_coordinates for rule in corrections)

for coordinate in runtime_coordinates:
    artifact = artifacts_by_coordinate[coordinate]
    runtime_item = runtime_by_coordinate[coordinate]
    rules = [rule for rule in corrections if (rule["slug"], rule["version"]) == coordinate]
    if rules:
        # CDN hashes pin original provenance. The approved correction must produce
        # the reviewed source bytes, and reversing it must recover that exact ZIP.
        output = io.BytesIO()
        by_path = {rule["path"]: rule for rule in rules}
        with zipfile.ZipFile(Path(sys.argv[1]).parent / artifact["file"]) as archive, zipfile.ZipFile(output, "w") as original:
            for info in archive.infolist():
                data = archive.read(info.filename)
                if info.filename in by_path:
                    rule = by_path[info.filename]
                    assert rule["archiveSha256"] == runtime_item["sha256"]
                    assert hashlib.sha256(data).hexdigest() == rule["afterSha256"]
                    text = data.decode("utf-8")
                    for before, after in reversed(rule["replacements"]):
                        text = text.replace(after, before)
                    data = text.encode("utf-8")
                    assert hashlib.sha256(data).hexdigest() == rule["beforeSha256"]
                original.writestr(info, data)
        assert hashlib.sha256(output.getvalue()).hexdigest() == runtime_item["sha256"], coordinate
    else:
        assert runtime_item["sha256"] == artifact["sha256"], coordinate
    parsed_url = urlsplit(runtime_item["url"])
    assert parsed_url.scheme == "https", coordinate
    # Both hosts serve the organisation's immutable skill artifacts; keep the check narrow.
    assert parsed_url.hostname in {"bjcdn.openstorage.cn", "openres.xfyun.cn"}, coordinate
    assert not parsed_url.query and not parsed_url.fragment, coordinate
    assert parsed_url.path.lower().endswith('.zip'), coordinate
PY

python3 - "$first" <<'PY'
import json
import sys
import zipfile
from pathlib import Path

output = Path(sys.argv[1])
manifest = json.loads((output / "artifacts.json").read_text(encoding="utf-8"))
artifacts = manifest["artifacts"]
assert [item["slug"] for item in artifacts] == sorted(item["slug"] for item in artifacts)

for item in artifacts:
    archive_path = output / item["file"]
    with zipfile.ZipFile(archive_path) as archive:
        names = archive.namelist()
        assert names == sorted(names), item["slug"]
        assert "SKILL.md" in names, item["slug"]
        assert "LICENSE.txt" in names, item["slug"]
        assert "NOTICE.md" in names, item["slug"]
        assert all(not name.startswith("/") and ".." not in Path(name).parts for name in names)
PY

while IFS= read -r filename; do
  cmp "$first/$filename" "$second/$filename"
done < <(python3 - "$first/artifacts.json" <<'PY'
import json
import sys
from pathlib import Path

data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
for artifact in data["artifacts"]:
    print(artifact["file"])
PY
)

mini_source="$tmp/mini-source"
mkdir -p "$mini_source"
cp -R "$REPO_ROOT/builtin-skills/skills/documentation-writer" "$mini_source/documentation-writer"
ln -s /etc/passwd "$mini_source/documentation-writer/outside.txt"

mini_catalog="$tmp/mini-catalog.json"
python3 - "$REPO_ROOT/builtin-skills/catalog.json" "$mini_catalog" <<'PY'
import json
import sys
from pathlib import Path

catalog = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
catalog["skills"] = [item for item in catalog["skills"] if item["slug"] == "documentation-writer"]
Path(sys.argv[2]).write_text(json.dumps(catalog), encoding="utf-8")
PY
mini_evals="$tmp/mini-evals.json"
printf '%s\n' \
  '{"schemaVersion":1,"cases":[{"slug":"documentation-writer","prompt":"test","acceptance":["safe"],"forbidden":["unsafe"]}]}' \
  >"$mini_evals"

if python3 "$BUILDER" \
  --source-root "$mini_source" \
  --catalog "$mini_catalog" \
  --evals "$mini_evals" \
  --output "$tmp/invalid-output" >"$tmp/invalid.stdout" 2>"$tmp/invalid.stderr"; then
  echo "FAIL: expected symlink validation to fail" >&2
  exit 1
fi
grep -q "symbolic links are not allowed" "$tmp/invalid.stderr"

# An original package declares "upstream": null and carries an original-work notice instead of
# pinned upstream provenance. Both halves are required: the flag alone is not provenance.
original_source="$tmp/original-source"
mkdir -p "$original_source"
cp -R "$REPO_ROOT/builtin-skills/skills/documentation-writer" "$original_source/documentation-writer"
cat >"$original_source/documentation-writer/NOTICE.md" <<'NOTICE'
# Original work notice

- Origin: this repository, `builtin-skills/skills/documentation-writer`
- Author: the SkillHub authors
- License: MIT; see `LICENSE.txt`
NOTICE

original_catalog="$tmp/original-catalog.json"
printf '%s\n' \
  '{"schemaVersion":1,"skills":[{"slug":"documentation-writer","version":"1.0.0","license":"MIT","upstream":null}]}' \
  >"$original_catalog"

python3 "$BUILDER" \
  --source-root "$original_source" \
  --catalog "$original_catalog" \
  --evals "$mini_evals" \
  --output "$tmp/original-output" >/dev/null
grep -q '"origin": "original"' "$tmp/original-output/artifacts.json"

# A placeholder commit is rejected: original packages must say so, not pin 40 zeros.
printf '%s\n' \
  '{"schemaVersion":1,"skills":[{"slug":"documentation-writer","version":"1.0.0","license":"MIT","upstream":{"repository":"https://github.com/iflytek/skillhub","commit":"0000000000000000000000000000000000000000","path":"builtin-skills/skills/documentation-writer"}}]}' \
  >"$tmp/zero-catalog.json"
if python3 "$BUILDER" \
  --source-root "$original_source" \
  --catalog "$tmp/zero-catalog.json" \
  --evals "$mini_evals" \
  --output "$tmp/zero-output" >"$tmp/zero.stdout" 2>"$tmp/zero.stderr"; then
  echo "FAIL: expected the placeholder upstream commit to be rejected" >&2
  exit 1
fi
grep -q 'must be a real revision' "$tmp/zero.stderr"

# The notice is what makes an original claim checkable; without it the build stops.
cp -R "$original_source/documentation-writer" "$tmp/noticeless-source-documentation-writer"
printf '# Upstream notice\n\n- License: MIT; see LICENSE.txt\n' \
  >"$tmp/noticeless-source-documentation-writer/NOTICE.md"
mkdir -p "$tmp/noticeless-source"
mv "$tmp/noticeless-source-documentation-writer" "$tmp/noticeless-source/documentation-writer"
if python3 "$BUILDER" \
  --source-root "$tmp/noticeless-source" \
  --catalog "$original_catalog" \
  --evals "$mini_evals" \
  --output "$tmp/noticeless-output" >"$tmp/noticeless.stdout" 2>"$tmp/noticeless.stderr"; then
  echo "FAIL: expected a missing original-work notice to be rejected" >&2
  exit 1
fi
grep -q "Original work notice" "$tmp/noticeless.stderr"

echo "build-builtin-skills-test passed"
