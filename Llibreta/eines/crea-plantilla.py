# SPDX-License-Identifier: AGPL-3.0-or-later
"""Crea assets/plantilla-llibretapp.xlsx. Cal openpyxl. Ús: python eines/crea-plantilla.py

L'app la llegeix amb interpretaPlantilla (js/importa.js): si canvies el nom d'una pestanya o l'ordre de les columnes, canvia-ho també allà.
Les dades comencen sempre a la fila 5. Els exemples són a la dreta, fora de les columnes que es llegeixen.
"""
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.properties import PageSetupProperties

TINTA, BLAU, SUAU, GRIS, RATLLA = '1B2540', '2C4FC7', 'D6E0FB', '56617C', 'C4CCDB'
fons = lambda c: PatternFill('solid', fgColor=c)
vora = Border(*[Side(style='thin', color=RATLLA)] * 4)
lletra = lambda mida=11, **k: Font(name='Calibri', size=mida, **{'color': TINTA, **k})
FILES = {'Alumnat': 400, 'Matèries': 40, 'Horari': 20}

llibre = Workbook()


def pestanya(nom, titol, ajuda, columnes, exemple, color=BLAU):
    """columnes: [(títol, amplada)]; exemple: files amb les mateixes columnes."""
    f = llibre.create_sheet(nom)
    f.sheet_view.showGridLines = False
    f.sheet_properties.tabColor = color
    n = len(columnes)
    f['A1'], f['A2'] = titol, ajuda
    f['A1'].font, f['A2'].font = lletra(16, bold=True), lletra(11, color=GRIS)
    f['A2'].alignment = Alignment(wrap_text=True, vertical='top')
    f.merge_cells(start_row=2, start_column=1, end_row=2, end_column=n)
    f.row_dimensions[1].height, f.row_dimensions[2].height, f.row_dimensions[4].height = 26, 50, 34
    for bloc, (des, fort) in enumerate(((1, BLAU), (n + 2, GRIS))):
        for j, (text, ample) in enumerate(columnes):
            c = f.cell(4, des + j, text)
            c.font, c.fill, c.border = lletra(bold=True, color='FFFFFF'), fons(fort), vora
            c.alignment = Alignment(wrap_text=True, vertical='center', horizontal='left')
            f.column_dimensions[c.column_letter].width = ample if not bloc else max(9, ample * .7)
    e = f.cell(3, n + 2, 'Exemple (no es llegeix)')
    e.font = lletra(11, bold=True, color=GRIS)
    f.column_dimensions[f.cell(1, n + 1).column_letter].width = 4
    for i, fila in enumerate(exemple):
        for j, v in enumerate(fila):
            c = f.cell(5 + i, n + 2 + j, v)
            c.font, c.border, c.fill = lletra(10, color=GRIS), vora, fons('F4F6FB')
            c.alignment = Alignment(wrap_text=True, vertical='center')
    for i in range(5, 5 + FILES.get(nom, 0)):
        for j in range(1, n + 1):
            c = f.cell(i, j)
            c.border, c.font, c.number_format = vora, lletra(), '@'
    f.freeze_panes = 'A5'
    f.page_setup.orientation, f.page_setup.fitToWidth, f.page_setup.fitToHeight = 'landscape', 1, 0
    f.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    return f


def tria(f, rang, formula, missatge):
    v = DataValidation(type='list', formula1=formula, allow_blank=True, showErrorMessage=True, errorTitle='LlibretApp', error=missatge)
    f.add_data_validation(v)
    v.add(rang)


# ---------- Comença aquí ----------
f = llibre.active
f.title = 'Comença aquí'
f.sheet_view.showGridLines = False
f.sheet_properties.tabColor = TINTA
f.column_dimensions['A'].width, f.column_dimensions['B'].width, f.column_dimensions['C'].width = 18, 58, 46
f['A1'] = 'Plantilla de dades de la LlibretApp'
f['A1'].font = lletra(18, bold=True)
f['A2'] = 'Omple les quatre pestanyes en aquest ordre. Després, a l’app: Ajustos › Alumnat i matèries › Importa.'
f['A2'].font = lletra(11, color=GRIS)
files = [('Pestanya', 'Què hi poses', 'D’on ho pots treure'),
         ('Dades', 'El curs i les dates de cada avaluació. Si tens l’horari al Google Calendar, el nom del calendari.', 'Calendari del centre'),
         ('Matèries', 'Un codi curt, el nom i els grups que la fan. Una fila per llista: si fas la mateixa matèria a dos grups per separat, dues files.', 'El teu horari'),
         ('Alumnat', 'Cognoms i nom en columnes separades, i el grup.', 'Llista de classe o programa de gestió del centre'),
         ('Horari', 'Les hores i, a cada dia, el codi de la matèria. No cal si fas servir el Google Calendar.', 'El teu horari')]
for i, fila in enumerate(files):
    for j, v in enumerate(fila):
        c = f.cell(4 + i, 1 + j, v)
        c.border, c.alignment = vora, Alignment(wrap_text=True, vertical='center')
        c.font = lletra(bold=True, color='FFFFFF') if not i else lletra(bold=not j)
        if not i:
            c.fill = fons(BLAU)
    f.row_dimensions[4 + i].height = 24 if not i else 48
notes = ['Aquest fitxer tindrà noms d’alumnes: no el donis a cap IA ni el pengis enlloc. L’app el llegeix al teu ordinador.',
         'També el pots omplir amb Google Sheets. Quan acabis: Fitxer › Baixa › Microsoft Excel (.xlsx).',
         'Si durant el curs hi ha canvis, corregeix-lo i torna’l a importar: les observacions es conserven. No canviïs els codis de les matèries.']
for i, t in enumerate(notes):
    c = f.cell(10 + i, 1, t)
    f.merge_cells(start_row=10 + i, start_column=1, end_row=10 + i, end_column=3)
    c.font, c.alignment = lletra(11, bold=not i), Alignment(wrap_text=True, vertical='center')
    f.row_dimensions[10 + i].height = 34
f['A10'].fill = fons('FBE7B8')
f.page_setup.orientation, f.page_setup.fitToWidth, f.page_setup.fitToHeight = 'landscape', 1, 0
f.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)

# ---------- Dades ----------
f = pestanya('Dades', 'Dades generals', 'Escriu a la columna B. Les dates, com 07/09/2026.', [('Què', 44), ('Valor', 30)],
             [('Curs', '2026-2027'), ('1a avaluació: comença', '07/09/2026'), ('1a avaluació: acaba', '30/11/2026'), ('2a avaluació: comença', '01/12/2026'),
              ('2a avaluació: acaba', '09/04/2027'), ('3a avaluació: comença', '12/04/2027'), ('3a avaluació: acaba', '22/06/2027'), ('Nom del Google Calendar (opcional)', 'Classes')])
for i, t in enumerate(['Curs', *[f'{n}a avaluació: {q}' for n in (1, 2, 3) for q in ('comença', 'acaba')], 'Nom del Google Calendar (opcional)']):
    a, b = f.cell(5 + i, 1, t), f.cell(5 + i, 2)
    a.font, a.border, a.fill, b.border, b.font = lletra(bold=True), vora, fons(SUAU), vora, lletra()
    b.number_format, b.alignment = 'dd/mm/yyyy' if 0 < i < 7 else '@', Alignment(horizontal='left')
f.column_dimensions['D'].width = 34

# ---------- Matèries ----------
f = pestanya('Matèries', 'Matèries', 'Una fila per llista. El codi, curt i sense repetir (Soc3, Mat4-A): és el que veuràs a l’app i a l’horari. L’última columna només cal si fas servir el Google Calendar.',
             [('Codi', 14), ('Nom', 32), ('Grups que la fan', 26), ('Títol al Google Calendar (opcional)', 34)],
             [('Soc3', 'Socials 3r', '3A, 3B', 'Socials 3r ESO'), ('Mat4-A', 'Matemàtiques 4t A', '4A', ''), ('Tut4', 'Tutoria 4t', '4A', '')])

# ---------- Alumnat ----------
f = pestanya('Alumnat', 'Alumnat', 'Una fila per alumne. Cadascú queda apuntat a totes les matèries del seu grup. Si algú no les fa totes, escriu a l’última columna els codis de les que sí que fa, separats per comes.',
             [('Cognoms', 30), ('Nom', 20), ('Grup', 10), ('Article (el / la)', 12), ('Matèries, només si no fa totes les del grup', 34)],
             [('Vila Pons', 'Laia', '3A', 'la', ''), ('El Idrissi', 'Omar', '3B', 'el', ''), ('Serra Mas', 'Pol', '4A', 'el', 'Tut4')])
tria(f, 'D5:D404', '"el,la"', 'Escriu «el» o «la», o deixa-ho buit.')

# ---------- Horari ----------
f = pestanya('Horari', 'Horari setmanal', 'A cada casella, el codi de la matèria. Dues hores seguides de la mateixa matèria compten com una sola sessió. Deixa buides les hores sense classe.',
             [('Comença', 11), ('Acaba', 11), *[(d, 14) for d in ('Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres')]],
             [('08:00', '09:00', 'Soc3', '', 'Mat4-A', '', 'Soc3'), ('09:00', '10:00', '', 'Soc3', 'Mat4-A', 'Tut4', ''), ('10:00', '11:00', 'Mat4-A', '', '', '', '')])
tria(f, 'C5:G24', "'Matèries'!$A$5:$A$44", 'Aquest codi no és a la pestanya Matèries.')

llibre.properties.creator, llibre.properties.title = 'Felip Sarroca', 'Plantilla de dades de la LlibretApp'
desti = Path(__file__).resolve().parent.parent / 'assets' / 'plantilla-llibretapp.xlsx'
llibre.save(desti)
print(desti)
