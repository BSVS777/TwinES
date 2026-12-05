"""Helpers over python-docx shared by the Plan and the Informe generators.

Everything here is deterministic: no timestamps, no random ids.
"""
from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

FONT = "Calibri"
MONO = "Consolas"
NAVY = RGBColor(0x1F, 0x38, 0x64)
HEADER_FILL = "1F3864"
LABEL_FILL = "DCE6F2"
ZEBRA_FILL = "F4F7FB"
TEXT_WIDTH_CM = 16.59  # Letter (21.59 cm) minus two 2.5 cm margins


# --------------------------------------------------------------------------- low level
def _set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    for old in tc_pr.findall(qn("w:shd")):
        tc_pr.remove(old)
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def _set_cell_margins(table, top=40, bottom=40, left=80, right=80) -> None:
    tbl_pr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for side, val in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tbl_pr.append(mar)


def _field(paragraph, instr: str, cached: str = "", bold=None, size=None) -> None:
    """Insert a complex field (begin / instrText / separate / cached / end)."""

    def run_with(child):
        r = paragraph.add_run()
        if bold is not None:
            r.bold = bold
        if size is not None:
            r.font.size = Pt(size)
        r._r.append(child)
        return r

    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    run_with(begin)
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = f" {instr} "
    run_with(it)
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    run_with(sep)
    r = paragraph.add_run(cached)
    if bold is not None:
        r.bold = bold
    if size is not None:
        r.font.size = Pt(size)
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run_with(end)


def _fonts(style, name: str) -> None:
    style.font.name = name
    rpr = style.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
        rfonts.set(qn(attr), name)
    for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if rfonts.get(qn(attr)) is not None:
            del rfonts.attrib[qn(attr)]


# --------------------------------------------------------------------------- mini markup
_TOKEN = re.compile(r"(`[^`]+`|\*\*[^*]+\*\*)")


def add_runs(paragraph, text: str, size: float | None = None, bold: bool = False, color=None) -> None:
    """Write `text` into `paragraph`. Supports `code` and **bold** spans."""
    for part in _TOKEN.split(text):
        if not part:
            continue
        if part.startswith("`") and part.endswith("`"):
            r = paragraph.add_run(part[1:-1])
            r.font.name = MONO
            r._r.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), MONO)
            r.font.size = Pt((size or 11) - 1)
        elif part.startswith("**") and part.endswith("**"):
            r = paragraph.add_run(part[2:-2])
            r.bold = True
            if size:
                r.font.size = Pt(size)
        else:
            r = paragraph.add_run(part)
            if bold:
                r.bold = True
            if size:
                r.font.size = Pt(size)
        if color is not None:
            r.font.color.rgb = color


# --------------------------------------------------------------------------- document
class Doc:
    """Wrapper that owns numbering counters for tables and figures."""

    def __init__(self, short_title: str):
        self.d = Document()
        self.short_title = short_title
        self.table_no = 0
        self.figure_no = 0
        self._setup_page()
        self._setup_styles()
        self._setup_header_footer()
        self._setup_settings()

    # -- setup
    def _setup_page(self) -> None:
        s = self.d.sections[0]
        s.orientation = WD_ORIENT.PORTRAIT
        s.page_width = Cm(21.59)
        s.page_height = Cm(27.94)
        for side in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
            setattr(s, side, Cm(2.5))
        s.header_distance = Cm(1.2)
        s.footer_distance = Cm(1.2)
        s.different_first_page_header_footer = True

    def _setup_styles(self) -> None:
        st = self.d.styles
        normal = st["Normal"]
        _fonts(normal, FONT)
        normal.font.size = Pt(11)
        normal.paragraph_format.space_after = Pt(6)
        normal.paragraph_format.line_spacing = 1.08
        for name, size, before, after in (("Heading 1", 16, 18, 8), ("Heading 2", 13, 14, 6), ("Heading 3", 11.5, 10, 4)):
            h = st[name]
            _fonts(h, FONT)
            h.font.size = Pt(size)
            h.font.bold = True
            h.font.italic = False
            h.font.color.rgb = NAVY
            h.paragraph_format.space_before = Pt(before)
            h.paragraph_format.space_after = Pt(after)
            h.paragraph_format.keep_with_next = True
        cap = st["Caption"]
        _fonts(cap, FONT)
        cap.font.size = Pt(9.5)
        cap.font.bold = True
        cap.font.italic = False
        cap.font.color.rgb = NAVY
        cap.paragraph_format.space_before = Pt(8)
        cap.paragraph_format.space_after = Pt(4)
        for name in ("List Bullet", "List Bullet 2"):
            _fonts(st[name], FONT)
            st[name].paragraph_format.space_after = Pt(3)
        for lvl in (1, 2, 3):
            try:
                _fonts(st[f"TOC {lvl}"], FONT)
            except KeyError:
                pass

    def _setup_header_footer(self) -> None:
        s = self.d.sections[0]
        hp = s.header.paragraphs[0]
        hp.text = ""
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        r = hp.add_run(self.short_title)
        r.font.size = Pt(9)
        r.font.color.rgb = RGBColor(0x59, 0x59, 0x59)
        p_pr = hp._p.get_or_add_pPr()
        bdr = OxmlElement("w:pBdr")
        bottom = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "4"), ("space", "1"), ("color", "A6A6A6")):
            bottom.set(qn(f"w:{k}"), v)
        bdr.append(bottom)
        p_pr.append(bdr)
        fp = s.footer.paragraphs[0]
        fp.text = ""
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        for txt, instr, cached in (("Página ", "PAGE", "1"), (" de ", "NUMPAGES", "1")):
            r = fp.add_run(txt)
            r.font.size = Pt(9)
            _field(fp, instr, cached, size=9)

    def _setup_settings(self) -> None:
        settings = self.d.settings.element
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        settings.append(uf)

    # -- text blocks
    def h1(self, text: str, page_break_before: bool = False):
        p = self.d.add_heading(text, level=1)
        if page_break_before:
            p.paragraph_format.page_break_before = True
        return p

    def h2(self, text: str):
        return self.d.add_heading(text, level=2)

    def h3(self, text: str):
        return self.d.add_heading(text, level=3)

    def p(self, text: str = "", align=None, size=None, bold=False, space_after=None, keep_next=False, italic=False):
        par = self.d.add_paragraph()
        add_runs(par, text, size=size, bold=bold)
        if italic:
            for r in par.runs:
                r.italic = True
        if align == "center":
            par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        elif align == "right":
            par.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        elif align == "justify":
            par.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        if space_after is not None:
            par.paragraph_format.space_after = Pt(space_after)
        if keep_next:
            par.paragraph_format.keep_with_next = True
        return par

    def bullets(self, items, level: int = 1):
        style = "List Bullet" if level == 1 else "List Bullet 2"
        for it in items:
            par = self.d.add_paragraph(style=style)
            add_runs(par, it)

    def page_break(self) -> None:
        self.d.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def note(self, text: str) -> None:
        """A shaded one-cell callout."""
        t = self.d.add_table(rows=1, cols=1)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.style = "Table Grid"
        c = t.rows[0].cells[0]
        _set_cell_shading(c, "FFF4D6")
        c.paragraphs[0].text = ""
        add_runs(c.paragraphs[0], text, size=10)
        c.paragraphs[0].paragraph_format.space_after = Pt(2)
        _set_cell_margins(t, 60, 60, 120, 120)
        self.d.add_paragraph().paragraph_format.space_after = Pt(2)

    # -- captions
    def _caption(self, kind: str, text: str, keep_next: bool) -> None:
        if kind == "Tabla":
            self.table_no += 1
            n = self.table_no
        else:
            self.figure_no += 1
            n = self.figure_no
        par = self.d.add_paragraph(style="Caption")
        par.add_run(f"{kind} ")
        _field(par, f"SEQ {kind} \\* ARABIC", str(n), bold=True)
        add_runs(par, f". {text}", bold=True)
        par.paragraph_format.keep_with_next = keep_next

    # -- tables
    def table(self, headers, rows, widths, caption: str | None = None, size: float = 9, zebra: bool = True,
              align_center_cols=(), bold_first_col: bool = False, caption_after: bool = False):
        """Add a data table with shaded header, fixed layout and a numbered caption (above by default)."""
        if caption and not caption_after:
            self._caption("Tabla", caption, keep_next=True)
        total = sum(widths)
        scale = TEXT_WIDTH_CM / total if total > TEXT_WIDTH_CM else 1.0
        widths = [w * scale for w in widths]
        t = self.d.add_table(rows=1, cols=len(headers))
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        tbl_pr = t._tbl.tblPr
        layout = OxmlElement("w:tblLayout")
        layout.set(qn("w:type"), "fixed")
        tbl_pr.append(layout)
        _set_cell_margins(t)
        hdr = t.rows[0]
        tr_pr = hdr._tr.get_or_add_trPr()
        th = OxmlElement("w:tblHeader")
        th.set(qn("w:val"), "true")
        tr_pr.append(th)
        for i, h in enumerate(headers):
            c = hdr.cells[i]
            c.width = Cm(widths[i])
            _set_cell_shading(c, HEADER_FILL)
            c.paragraphs[0].text = ""
            add_runs(c.paragraphs[0], h, size=size, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
            c.paragraphs[0].paragraph_format.space_after = Pt(0)
            if i in align_center_cols:
                c.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        for ri, row in enumerate(rows):
            cells = t.add_row().cells
            cs = t.rows[-1]._tr.get_or_add_trPr()
            cant = OxmlElement("w:cantSplit")
            cant.set(qn("w:val"), "true")
            cs.append(cant)
            for i, val in enumerate(row):
                c = cells[i]
                c.width = Cm(widths[i])
                if zebra and ri % 2 == 1:
                    _set_cell_shading(c, ZEBRA_FILL)
                self._fill_cell(c, val, size, bold=(bold_first_col and i == 0))
                if i in align_center_cols:
                    for par in c.paragraphs:
                        par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if caption and caption_after:
            self._caption("Tabla", caption, keep_next=False)
        sp = self.d.add_paragraph()
        sp.paragraph_format.space_after = Pt(4)
        return t

    def _fill_cell(self, cell, val, size, bold=False) -> None:
        text = "" if val is None else str(val)
        lines = text.split("\n")
        first = True
        for line in lines:
            par = cell.paragraphs[0] if first else cell.add_paragraph()
            if first:
                par.text = ""
            first = False
            bullet = line.startswith("- ")
            add_runs(par, ("• " + line[2:]) if bullet else line, size=size, bold=bold)
            par.paragraph_format.space_after = Pt(1)
            par.paragraph_format.line_spacing = 1.0
            if bullet:
                par.paragraph_format.left_indent = Cm(0.3)
                par.paragraph_format.first_line_indent = Cm(-0.3)

    def kv_table(self, pairs, label_w: float = 4.2, caption: str | None = None, size: float = 9.5):
        """Two-column table (label | value) used for the course templates."""
        if caption:
            self._caption("Tabla", caption, keep_next=True)
        value_w = TEXT_WIDTH_CM - label_w
        t = self.d.add_table(rows=0, cols=2)
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        layout = OxmlElement("w:tblLayout")
        layout.set(qn("w:type"), "fixed")
        t._tbl.tblPr.append(layout)
        _set_cell_margins(t)
        for label, value in pairs:
            row = t.add_row()
            cs = row._tr.get_or_add_trPr()
            cant = OxmlElement("w:cantSplit")
            cant.set(qn("w:val"), "true")
            cs.append(cant)
            a, b = row.cells
            a.width = Cm(label_w)
            b.width = Cm(value_w)
            _set_cell_shading(a, LABEL_FILL)
            a.paragraphs[0].text = ""
            add_runs(a.paragraphs[0], label, size=size, bold=True)
            a.paragraphs[0].paragraph_format.space_after = Pt(1)
            self._fill_cell(b, value, size)
        sp = self.d.add_paragraph()
        sp.paragraph_format.space_after = Pt(4)
        return t

    # -- figures
    def figure(self, path: Path, caption: str, width_cm: float | None = 15.0, height_cm: float | None = None) -> None:
        par = self.d.add_paragraph()
        par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        par.paragraph_format.keep_with_next = True
        par.paragraph_format.space_after = Pt(2)
        run = par.add_run()
        if height_cm is not None:
            run.add_picture(str(path), height=Cm(height_cm))
        else:
            run.add_picture(str(path), width=Cm(width_cm))
        self._caption("Figura", caption, keep_next=False)
        self.d.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER

    # -- cover and toc
    def cover(self, doc_title: str, members, professor: str, date_text: str, project: str, group: str) -> None:
        d = self.d

        def centered(text, size, bold=False, color=None, after=6, before=0):
            par = d.add_paragraph()
            par.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = par.add_run(text)
            r.font.size = Pt(size)
            r.bold = bold
            if color is not None:
                r.font.color.rgb = color
            par.paragraph_format.space_after = Pt(after)
            par.paragraph_format.space_before = Pt(before)
            return par

        centered("Universidad Técnica Nacional", 20, True, NAVY, after=2, before=24)
        centered("Ingeniería en Software", 14, False, None, after=2)
        centered("Pruebas de Software (ISW-622)", 14, False, None, after=40)
        centered(doc_title, 30, True, NAVY, after=14, before=40)
        centered(project, 16, False, None, after=2)
        centered(group, 14, False, None, after=48)
        centered("Integrantes", 12, True, NAVY, after=4)
        for name, role in members:
            centered(f"{name} ({role})", 12, False, None, after=2)
        centered("Profesor", 12, True, NAVY, after=4, before=26)
        centered(professor, 12, False, None, after=2)
        centered("Costa Rica", 12, False, None, after=2, before=44)
        centered(date_text, 12, False, None, after=2)
        self.page_break()

    def toc(self) -> None:
        par = self.d.add_paragraph()
        r = par.add_run("Tabla de contenidos")
        r.bold = True
        r.font.size = Pt(16)
        r.font.color.rgb = NAVY
        par.paragraph_format.space_after = Pt(10)
        par.paragraph_format.keep_with_next = True
        toc_par = self.d.add_paragraph()
        _field(toc_par, 'TOC \\o "1-3" \\h \\z \\u',
               "Haga clic derecho y seleccione Actualizar campo si no aparece la tabla")
        self.page_break()


def style_check(doc: Document) -> list[str]:
    """Return a list of problems found in the generated document structure (used by the build)."""
    problems = []
    if not any(p.style.name == "Heading 1" for p in doc.paragraphs):
        problems.append("no Heading 1")
    return problems
