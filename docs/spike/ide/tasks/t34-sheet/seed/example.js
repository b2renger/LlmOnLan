// A small budget. Run: node example.js
const { evaluate } = require('./sheet.js');
console.log(evaluate({
    A1: 'Paper', B1: '12.5', C1: '4',
    A2: 'Ink', B2: '30', C2: '2',
    A3: 'Total', B3: '=SUM(B1:B2)', C3: '=B1*C1+B2*C2',
    A4: '=IF(C3>100,"over","ok")&" ("&ROUND(C3/100*100,0)&"%)"',
}));
