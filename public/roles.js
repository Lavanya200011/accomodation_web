(() => {
  function mount(mode) {
    const row = document.querySelector('#authNameRow');
    if (!row) return;
    let field = document.querySelector('#roleField');
    if (!field) {
      field = document.createElement('fieldset');
      field.id = 'roleField';
      field.className = 'role-field';
      field.innerHTML = '<legend>What brings you here?</legend><label><input name="role" type="radio" value="searcher" checked>Find a room</label><label><input name="role" type="radio" value="owner">List my rooms</label>';
      row.before(field);
    }
    field.hidden = mode !== 'register';
  }
  window.ggRoleMode = mount;
  mount(document.querySelector('.auth-tabs [aria-selected="true"]')?.dataset.mode);
})();
