"""
Fix generate_report.py:
1. Replace all problematic Unicode chars with ASCII equivalents.
2. Fix string literals where "CrackIt" title appears inside double-quoted strings
   without escaping (causing SyntaxError).
"""
import re

path = r'd:\AI Based interview preparation plateform\generate_report.py'
content = open(path, encoding='utf-8').read()

# Step 1: Replace Unicode special chars
replacements = {
    '\u201c': '"',
    '\u201d': '"',
    '\u2018': "'",
    '\u2019': "'",
    '\u2014': '-',
    '\u2013': '-',
    '\ufffd': '-',
}
for bad, good in replacements.items():
    content = content.replace(bad, good)

# Step 2: Remove/fix problematic quotes in string literals
# Pattern: a double-quoted string containing unescaped " around "CrackIt"
# Line 437: "We hereby declare that the project report entitled "CrackIt - AI-Based Interview "
# and line 438: "Preparation Platform" submitted ...

# Fix declaration block body
old_decl = (
    '    body = (\n'
    '        "We hereby declare that the project report entitled "CrackIt - AI-Based Interview "\n'
    '        "Preparation Platform" submitted by us to Devang Patel Institute of Advance Technology and "\n'
    '        "Research (DEPSTAR), Changa, in partial fulfilment of the requirements for the award of the "\n'
    '        "degree of B.Tech in Computer Science & Engineering, from the Department of Computer Science "\n'
    '        "& Engineering, DEPSTAR, FTE, is a record of bonafide Project-III (CE363) carried out by us "\n'
    '        "under the guidance of Mr. Sandeep Maheta. We further declare that the work carried out and "\n'
    '        "documented in this project report has not been submitted anywhere else either in part or in "\n'
)

new_decl = (
    '    body = (\n'
    '        "We hereby declare that the project report entitled CrackIt - AI-Based Interview "\n'
    '        "Preparation Platform, submitted by us to Devang Patel Institute of Advance Technology and "\n'
    '        "Research (DEPSTAR), Changa, in partial fulfilment of the requirements for the award of the "\n'
    '        "degree of B.Tech in Computer Science and Engineering, from the Department of Computer Science "\n'
    '        "and Engineering, DEPSTAR, FTE, is a record of bonafide Project-III (CE363) carried out by us "\n'
    '        "under the guidance of Mr. Sandeep Maheta. We further declare that the work carried out and "\n'
    '        "documented in this project report has not been submitted anywhere else either in part or in "\n'
)

if old_decl in content:
    content = content.replace(old_decl, new_decl, 1)
    print('Fixed declaration body block.')
else:
    print('Declaration body block NOT FOUND. Searching...')
    idx = content.find('"We hereby declare')
    if idx != -1:
        print(repr(content[idx:idx+400]))

# Check compile
try:
    compile(content, path, 'exec')
    print('File compiles OK!')
    open(path, 'w', encoding='utf-8').write(content)
    print('Saved successfully.')
except SyntaxError as e:
    print(f'SyntaxError at line {e.lineno}: {e.msg}')
    print(f'Text: {e.text!r}')
    lines = content.splitlines()
    if e.lineno:
        start = max(0, e.lineno - 3)
        end = min(len(lines), e.lineno + 3)
        for i, l in enumerate(lines[start:end], start + 1):
            marker = '>>>' if i == e.lineno else '   '
            print(f'{marker} {i:4}: {l}')
