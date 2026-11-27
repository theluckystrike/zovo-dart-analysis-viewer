'use strict';
module.exports = {
  prefix: 'zovoDartview',
  triesKey: 'zovoDartview.proTrial',
  slot: '#protools',
  tools: [
    { id: 'auditDartConfig', title: 'Audit Dart analysis and build config', command: 'zovoDartview.auditDartConfig' },
    { id: 'diffDartConfig', title: 'Compare two Dart config files', command: 'zovoDartview.diffDartConfig' },
    { id: 'exportDartInventory', title: 'Export Dart rule inventory', command: 'zovoDartview.exportDartInventory' },
  ],
};
