// Entry point for the documented command `node --test tests/js/`.
// Failure this prevents: the documented command running nothing. Node 22
// reads a directory argument as a module path and loads this index, so it
// loads every *.test.js file beside it. `node --test tests/js/*.test.js`
// runs the same tests file by file.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

for (const name of fs.readdirSync(__dirname).sort()) {
  if (name.endsWith('.test.js')) require(path.join(__dirname, name));
}
