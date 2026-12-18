'use strict';
window.DlpUI = (() => {
  function el(tag,text,cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function append(node,...children) { node.append(...children); return node; }
  function button(label,action,primary=false) {
    const node = el('button',label,primary?'primary':'secondary');
    node.type = 'button';
    node.onclick = action;
    return node;
  }
  const panel = (title,...items) => append(el('section',null,'panel'),el('h2',title),...items);
  const group = (...items) => append(el('div',null,'toolbar'),...items);
  const link = (label,route) => {
    const node = Object.assign(el('a',label),{href:'#'+route});
    node.addEventListener('click',()=>{
      const modal = node.closest('dialog');
      if (modal) modal.close();
    });
    return node;
  };
  function table(headers,rows) {
    const body = el('tbody');
    const head = append(el('thead'),append(el('tr'),...headers.map(header=>el('th',header))));
    for (const row of rows) {
      const tr = el('tr');
      for (const value of row) {
        const cell = el('td');
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value ?? '—';
        tr.append(cell);
      }
      body.append(tr);
    }
    return rows.length ? append(el('div',null,'tablewrap'),append(el('table'),head,body)) :
      el('p','无匹配记录。','notice');
  }
  function control(field) {
    const node = el(field.options ? 'select' : 'input');
    node.name = field.key;
    if (field.label) node.setAttribute("aria-label",field.label);
    if (field.options) {
      for (const value of field.options) {
        const [key,label] = Array.isArray(value) ? value : [value,value];
        node.append(Object.assign(el('option',label),{value:key}));
      }
    } else {
      node.type = field.type || 'text';
      if (field.type === 'number') {
        node.min = String(field.min ?? 0);
        if (field.max != null) node.max = String(field.max);
        if (field.step != null) node.step = String(field.step);
      }
      if (node.type === 'text') node.maxLength = 160;
    }
    if (field.type === 'checkbox') node.checked = !!field.value;
    else {
      if (field.value != null) node.value = field.value;
      node.required = field.required !== false;
    }
    return node;
  }
  function dialog(title,content) {
    const node = el('dialog');
    const heading = el('h2',title);
    heading.id = 'dialog-title';
    node.setAttribute('aria-labelledby',heading.id);
    node.append(heading,content,button('关闭',()=>node.close()));
    node.addEventListener('close',()=>node.remove(),{once:true});
    document.body.append(node);
    node.showModal();
    return node;
  }
  function form(title,fields,submit,saveLabel='保存') {
    const node = el('form',null,'form dialog-form');
    const error = el('p',null,'error');
    error.setAttribute('role','alert');
    for (const field of fields) node.append(append(el('label',field.label),control(field)));
    const save = el('button',saveLabel,'primary');
    save.type = 'submit';
    node.append(save,error);
    const modal = dialog(title,node);
    node.onsubmit = event => {
      event.preventDefault();
      try {
        const data = Object.fromEntries(fields.map(field=>{
          const input = node.elements.namedItem(field.key);
          const value = field.type === 'checkbox' ? input.checked :
            field.type === 'number' ? input.valueAsNumber : input.value.trim();
          if (value === '' && field.required !== false) throw Error('请填写' + field.label);
          return [field.key,value];
        }));
        const result = submit(data);
        modal.close();
        if (result?.outcome) details('模拟操作结果', [
          ['操作',result.operation],['结果',result.outcome],['原因',result.reason],
          ['来源',result.source],['查看记录',link('日志审计','audit')]
        ]);
      } catch (err) { error.textContent = err.message; }
    };
  }
  function details(title,entries) {
    return dialog(title,table(['字段','内容'],entries));
  }
  function list(headers,items,renderRow,filterOptions=[],onFilter=()=>{}) {
    const search = Object.assign(el('input'),{placeholder:'搜索记录',type:'search'});
    search.setAttribute('aria-label','搜索记录');
    const filter = control({key:'filter',options:[['','全部'],...filterOptions]});
    filter.setAttribute('aria-label','分类筛选');
    const output = el('div');
    const paging = group();
    let page = 0;
    function update() {
      const term = search.value.trim().toLowerCase();
      const filtered = items.filter(item => Object.values(item).join(' ').toLowerCase().includes(term) &&
        (!filter.value || Object.values(item).includes(filter.value)));
      onFilter(filtered);
      const count = Math.max(1,Math.ceil(filtered.length/12));
      output.replaceChildren(table(headers,filtered.slice(page*12,page*12+12).map(renderRow)));
      const prev = button('上一页',()=>{page--;update();});
      const next = button('下一页',()=>{page++;update();});
      prev.disabled = page === 0;
      next.disabled = page+1 >= count;
      paging.replaceChildren(prev,el('span',`第 ${page+1} / ${count} 页 · ${filtered.length} 条`),next);
    }
    search.oninput = filter.onchange = () => {page=0;update();};
    update();
    return append(el('div'),filterOptions.length?group(search,filter):group(search),output,paging);
  }
  function download(name,data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    Object.assign(el('a'),{href:url,download:name}).click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return {el,append,button,panel,group,link,table,control,form,details,list,download};
})();
