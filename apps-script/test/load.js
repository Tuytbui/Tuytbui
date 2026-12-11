// Loads WebApp.gs into a Node sandbox so the pure functions (wa_compute_...) can be tested
const fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = function load() {
  const ctx = { console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'WebApp.gs'), 'utf8'), ctx);
  return ctx;
};
