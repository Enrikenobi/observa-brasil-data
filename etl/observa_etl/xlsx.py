"""Leitor mínimo de XLSX (só biblioteca padrão): devolve as linhas de cada aba como listas de texto."""

from __future__ import annotations

import io
import re
import zipfile
import xml.etree.ElementTree as ET

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}
_COL_RE = re.compile(r"([A-Z]+)")


def _col_index(ref: str) -> int:
    letters = _COL_RE.match(ref).group(1)
    n = 0
    for ch in letters:
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def sheets(raw: bytes) -> list[tuple[str, list[list[str]]]]:
    """[(nome da aba, linhas)] na ordem do arquivo. Células vazias viram ""."""
    z = zipfile.ZipFile(io.BytesIO(raw))
    shared: list[str] = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter(f"{{{NS['m']}}}t")))
    rels = {
        rel.get("Id"): rel.get("Target")
        for rel in ET.fromstring(z.read("xl/_rels/workbook.xml.rels")).findall("rel:Relationship", NS)
    }
    out = []
    for sheet in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS):
        target = rels.get(sheet.get(f"{{{NS['r']}}}id"), "")
        path = target.lstrip("/") if target.startswith("/") else f"xl/{target}"
        if path not in z.namelist():
            continue
        rows = []
        data = ET.fromstring(z.read(path)).find("m:sheetData", NS)
        for row in data.findall("m:row", NS) if data is not None else []:
            values: list[str] = []
            for cell in row.findall("m:c", NS):
                idx = _col_index(cell.get("r")) if cell.get("r") else len(values)
                while len(values) < idx:
                    values.append("")
                kind = cell.get("t")
                v = cell.find("m:v", NS)
                if kind == "s" and v is not None:
                    values.append(shared[int(v.text)])
                elif kind == "inlineStr":
                    values.append("".join(t.text or "" for t in cell.iter(f"{{{NS['m']}}}t")))
                else:
                    values.append(v.text if v is not None and v.text is not None else "")
            rows.append(values)
        out.append((sheet.get("name"), rows))
    return out
