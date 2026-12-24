const fs = require('fs');
const data = JSON.parse(fs.readFileSync('/tmp/fcf-debug.json', 'utf8'));

const actas = {};
let duplicates = 0;

for (const jornada in data) {
    for (const match of data[jornada]) {
        const acta = match.CODACTA;
        if (acta) {
            if (actas[acta]) {
                console.log(`Duplicate acta: ${acta}`);
                console.log('Match 1:', JSON.stringify(actas[acta]));
                console.log('Match 2:', JSON.stringify(match));
                duplicates++;
            } else {
                actas[acta] = match;
            }
        }
    }
}
console.log(`Total duplicates found: ${duplicates}`);
