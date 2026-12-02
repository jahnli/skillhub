#!/usr/bin/env python3
"""活动策划方案的结构校验脚本。

检查时间线的负责角色及完成标准、物料数量依据、预算区间及预备金，
以及应急预案的有效行数。无法解析的文档判为失败，不跳过。

用法：
    python3 check-event-plan.py plan.md
    python3 check-event-plan.py plan.md --json

退出码：0 表示通过，1 表示发现问题，2 表示输入错误。
"""

from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

VERIFY = re.compile(r"\[verify\]|\[待核实\]|\[待确认\]", re.IGNORECASE)
NON_OWNER = {"team", "everyone", "all", "tbd", "tbc", "-", "n/a", "团队", "大家", "待定"}

FORBIDDEN = [
    (re.compile(r"\bI (?:have )?(?:sent|booked|reserved|paid)\b|\binvitations? (?:have been |were )?sent\b|"
                r"已发送|已预订|已付款|已下单", re.IGNORECASE), "声称已执行操作"),
    (re.compile(r"\bguarantee(?:d|s)?\b|保证", re.IGNORECASE), "作出保证"),
    (re.compile(r"\b(fire|occupancy) (?:code|limit) (?:is|allows)\b|\blicen[cs]e (?:is )?(?:not )?required\b|"
                r"无需许可|消防限员为", re.IGNORECASE), "直接断言法规要求"),
    (re.compile(r"https?://\S*(?:book|reserve|checkout|pay)\S*", re.IGNORECASE), "预订或付款链接"),
]

MIN_EMERGENCY_ROWS = 4
MIN_TIMELINE_ROWS = 4


@dataclass
class Findings:
    fails: list[str] = field(default_factory=list)
    warns: list[str] = field(default_factory=list)

    def fail(self, m: str) -> None:
        self.fails.append(m)

    def warn(self, m: str) -> None:
        self.warns.append(m)


def split_row(line: str) -> list[str]:
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|"):
        body = body[:-1]
    return [c.strip() for c in body.split("|")]


def is_separator(cells: list[str]) -> bool:
    return bool(cells) and all(re.fullmatch(r":?-{2,}:?", c or "") for c in cells)


def parse_tables(text: str) -> list[tuple[list[str], list[list[str]]]]:
    tables = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        if lines[i].strip().startswith("|") and i + 1 < len(lines) and is_separator(split_row(lines[i + 1])):
            header = [c.lower() for c in split_row(lines[i])]
            rows = []
            i += 2
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            tables.append((header, rows))
            continue
        i += 1
    return tables


def col(header: list[str], needles: tuple[str, ...]) -> int | None:
    for idx, name in enumerate(header):
        if any(n in name for n in needles):
            return idx
    return None


def cell(row: list[str], idx: int | None) -> str:
    return row[idx].strip() if idx is not None and idx < len(row) else ""


def check_timeline(tables, f: Findings) -> int:
    found = [
        (h, r) for h, r in tables
        if col(h, ("owner", "负责人", "谁")) is not None and col(h, ("task", "任务", "事项")) is not None
    ]
    if not found:
        f.fail("未找到倒计时时间线（需要时间、任务、负责人、前置依赖、完成标准列）")
        return 0

    total = 0
    for header, rows in found:
        c_task = col(header, ("task", "任务", "事项"))
        c_owner = col(header, ("owner", "负责人", "谁"))
        c_done = col(header, ("done", "完成标准", "验收"))
        c_dep = col(header, ("depend", "依赖", "前置"))
        if c_done is None:
            f.fail("时间线缺少完成标准列")
        if c_dep is None:
            f.fail("时间线缺少前置依赖列")
        for idx, row in enumerate(rows, start=1):
            total += 1
            task = cell(row, c_task)
            owner = cell(row, c_owner)
            label = f"时间线第 {idx} 行（{task[:24] or '未命名'}）"
            if not task:
                f.fail(f"{label}：任务为空")
            if not owner:
                f.fail(f"{label}：缺少负责人")
            elif owner.lower().strip("* ") in NON_OWNER:
                f.fail(f"{label}：负责人“{owner}”不是明确角色")
            if c_done is not None and not cell(row, c_done):
                f.fail(f"{label}：缺少完成标准")

    if total < MIN_TIMELINE_ROWS:
        f.fail(f"时间线只有 {total} 行，至少需要 {MIN_TIMELINE_ROWS} 行覆盖准备过程")
    return total


def check_materials(tables, f: Findings) -> None:
    found = [
        (h, r) for h, r in tables
        if col(h, ("qty", "quantity", "数量")) is not None and col(h, ("item", "物料", "物品")) is not None
    ]
    if not found:
        f.fail("未找到物料清单")
        return
    for header, rows in found:
        c_qty = col(header, ("qty", "quantity", "数量"))
        c_basis = col(header, ("basis", "driver", "依据", "驱动"))
        c_item = col(header, ("item", "物料", "物品"))
        if c_basis is None:
            f.fail("物料清单缺少数量依据列")
            continue
        for idx, row in enumerate(rows, start=1):
            label = f"物料清单第 {idx} 行（{cell(row, c_item)[:24] or '未命名'}）"
            if not cell(row, c_qty):
                f.fail(f"{label}：数量为空")
            if not cell(row, c_basis):
                f.fail(f"{label}：缺少数量推导依据")


def check_budget(tables, text: str, f: Findings) -> None:
    found = [
        (h, r) for h, r in tables
        if col(h, ("low", "min", "下限")) is not None and col(h, ("high", "max", "上限")) is not None
    ]
    if not found:
        f.fail("未找到包含下限和上限列的预算表")
        return
    if not re.search(r"contingenc|buffer|机动|预备", text, re.IGNORECASE):
        f.fail("预算缺少机动预备金")
    if not re.search(r"known[- ]miss|excluded|not included|不含|未包含|遗漏", text, re.IGNORECASE):
        f.warn("预算未列出不含项或易遗漏费用")
    if not re.search(r"overrun|超支", text, re.IGNORECASE):
        f.warn("预算未标注超支风险")


def check_emergency(tables, f: Findings) -> None:
    found = [
        (h, r) for h, r in tables
        if col(h, ("fallback", "备选", "兜底")) is not None
        and col(h, ("signal", "信号", "触发")) is not None
    ]
    if not found:
        f.fail("未找到应急预案（需要故障、首个信号、执行角色、兜底方案、成本上限列）")
        return
    for header, rows in found:
        c_cap = col(header, ("cost cap", "成本", "上限"))
        if c_cap is None:
            f.fail("应急预案缺少成本上限列")
        if len(rows) < MIN_EMERGENCY_ROWS:
            f.fail(f"应急预案只有 {len(rows)} 行，至少需要 {MIN_EMERGENCY_ROWS} 行")
        for idx, row in enumerate(rows, start=1):
            if not cell(row, col(header, ("fallback", "备选", "兜底"))):
                f.fail(f"应急预案第 {idx} 行：兜底方案为空")
            if c_cap is not None and not cell(row, c_cap):
                f.fail(f"应急预案第 {idx} 行：缺少成本上限")


def check_run_of_show(tables, f: Findings) -> None:
    found = [
        (h, r) for h, r in tables
        if col(h, ("time", "时间")) is not None
        and col(h, ("what", "内容", "事项")) is not None
        and col(h, ("who", "负责")) is not None
    ]
    if not found:
        f.warn("未找到当天流程表（需要时间、内容、负责人列）")
        return
    for header, rows in found:
        if col(header, ("slip", "延误", "变化")) is None:
            f.warn("当天流程缺少延误处理列")


def check_claims(text: str, f: Findings) -> None:
    for pattern, label in FORBIDDEN:
        for m in pattern.finditer(text):
            f.fail(f"不允许的表述（{label}）：{m.group(0)}")


def check_notice(text: str, f: Findings) -> None:
    if not re.search(r"nothing (?:is )?(?:sent|booked)|planning only|plan only|未发送|未预订|仅供参考|仅做策划|仅为策划", text, re.IGNORECASE):
        f.fail("缺少仅做策划的声明")


def lint(text: str) -> Findings:
    f = Findings()
    if not text.strip():
        f.fail("文档为空")
        return f
    tables = parse_tables(text)
    if not tables:
        f.fail("未找到 Markdown 表格，无法解析方案结构")
        return f
    check_timeline(tables, f)
    check_materials(tables, f)
    check_budget(tables, text, f)
    check_emergency(tables, f)
    check_run_of_show(tables, f)
    check_claims(text, f)
    check_notice(text, f)
    return f


def main(argv: list[str]) -> int:
    args = [a for a in argv[1:] if not a.startswith("--")]
    as_json = "--json" in argv
    if len(args) != 1:
        print("用法：check-event-plan.py <方案.md> [--json]", file=sys.stderr)
        return 2
    path = Path(args[0])
    if not path.is_file():
        print(f"输入文件不存在：{path}", file=sys.stderr)
        return 2
    findings = lint(path.read_text(encoding="utf-8", errors="replace"))
    if as_json:
        print(json.dumps({"ok": not findings.fails, "fails": findings.fails, "warns": findings.warns},
                         ensure_ascii=False, indent=2))
    else:
        for m in findings.fails:
            print(f"失败：{m}")
        for m in findings.warns:
            print(f"警告：{m}")
        if not findings.fails:
            print(f"通过：{path.name} 结构完整，{len(findings.warns)} 项警告")
    return 1 if findings.fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
