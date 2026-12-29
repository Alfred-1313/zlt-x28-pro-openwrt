'use strict';
'require view';
'require x28.passwall as passwall';

return view.extend({
  load: function() { return passwall.load() },
  render: function(cfg) { return passwall.render(cfg) },
  handleSaveApply: null, handleSave: null, handleReset: null
});
