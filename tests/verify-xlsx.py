import sys
import os
if os.environ.get('FINANCE_PYTHON_DEPS'): sys.path.insert(0, os.environ['FINANCE_PYTHON_DEPS'])
from openpyxl import load_workbook
names=['Операции','Сводка','Категории','Подкатегории']
w=load_workbook('/tmp/finance-populated.xlsx',data_only=True)
assert w.sheetnames==names
assert [c.value for c in w[names[0]][1]]==['Дата','Время','Тип','Категория','Подкатегория','Сумма','Валюта','Комментарий']
assert [c.value for c in w[names[1]][1]]==['Показатель','Значение']
assert [c.value for c in w[names[2]][1]]==['Категория','Сумма расходов','Доля расходов','Количество операций']
assert [c.value for c in w[names[3]][1]]==['Категория','Подкатегория','Сумма расходов','Количество операций']
assert w[names[0]]['D2'].value=='Ғизо & <еда>'
assert w[names[0]]['H2'].value=='Салом & <мир> "тест"'
assert w[names[0]]['A2'].value=='2026-12-16'
assert w[names[0]]['F2'].value==10.5 and w[names[0]]['F2'].number_format=='0.00'
assert [w[names[1]][f'B{i}'].value for i in range(2,6)]==[200,10.5,189.5,2]
assert w[names[2]]['C2'].value==1 and w[names[2]]['C2'].number_format=='0.00%'
assert load_workbook('/tmp/finance-empty.xlsx').sheetnames==names
large=load_workbook('/tmp/finance-large.xlsx',read_only=True,data_only=True)
assert sum(1 for _ in large[names[0]].rows)==10001
assert large[names[1]]['B3'].value==100
print('XLSX independent reader: populated, empty and 10000 rows passed')
