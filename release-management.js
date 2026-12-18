'use strict';

function organizationPage() {
  const people=api.list('people');
  const departments=api.list('organizations');
  function editDepartment(record={}) {
    form('部门资料',[field('name','部门名称',record.name)],data=>{
      if (departments.some(dept=>dept.id!==record.id&&dept.name===data.name)) throw Error('部门名称已登记');
      update('organizations',{...data,id:record.id});
    });
  }
  function editUser(record={}) {
    if (!departments.length) return details('请先创建部门',[]);
    form('用户资料',[
      field('name','用户名称',record.name),field('account','授权业务账号',record.account || ''),
      field('department','所属部门',record.department || departments[0].id,departments.map(item=>[item.id,item.name])),
      field('terminal','关联终端',record.terminal || '未关联',['未关联',...terminalIds()])
    ],data=>{
      if (people.some(person=>person.id!==record.id&&person.account===data.account)) throw Error('账号已登记');
      update('people',{...data,id:record.id});
    });
  }
  function remove(kind,record) {
    form('确认移除 '+record.name,[toggle('verified','确认移除此条模拟记录')],({verified})=>{
      if (!verified) throw Error('请先勾选确认');
      api.removeOrganizationRecord(kind,record.id);
      render();
    },'移除记录');
  }
  return panel('企业部门及用户',
    group(button('新增部门',()=>editDepartment()),button('新增用户',()=>editUser())),
    table(['部门','成员','操作'],departments.map(item=>[item.name,people.filter(person=>person.department===item.id).length,
      group(button('编辑部门',()=>editDepartment(item)),button('删除部门',()=>remove('organizations',item)))])),
    table(['用户','账号','部门','关联终端','操作'],people.map(item=>[item.name,item.account,
      departments.find(dept=>dept.id===item.department)?.name,item.terminal,
      group(button('编辑用户',()=>editUser(item)),button('删除用户',()=>remove('people',item)))])));
}

function releasePage() {
  const terminals=api.list('terminals');
  const releases=api.list('releases');
  const policies=api.list('policies');
  const rules=api.list('rules');
  const targets = {
    '终端组':[...new Set(terminals.map(t=>t.group || (t.id==='DEMO-WIN-01'?'财务组':'研发组')))].map(group=>[group,group]),
    '部门':api.list('organizations').map(item=>[item.id,item.name]),
    '用户':api.list('people').map(item=>[item.id,item.name])
  };
  function prepare(scope) {
    if (!policies.length || !rules.length) return details('请先创建策略和规则',[
      ['规则',link('内容识别','rules')],['策略',link('安全策略','policies')]
    ]);
    if (!targets[scope].length) return details('当前范围没有候选对象',[['范围',scope]]);
    const descriptions=policies.map(p=>[p.id,p.name]);
    form('发布目标 · '+scope,[
      field('target','发布对象',targets[scope][0][0],targets[scope]),
      field('policy','关联策略',descriptions[0][0],descriptions),
      field('rule','检测规则',rules[0].id,rules.map(r=>[r.id,r.name])),
      field('fingerprintVersion','指纹库版本','DEMO-FP-V1')
    ],input=>{api.deployPolicy({...input,scope});render();},'确认发布');
  }
  function receive(release,receipt) {
    form('模拟终端回执',[
      field('action','回执结果','成功',['成功','失败'])
    ],data=>operate(()=>api.receivePolicy(release.id,receipt.terminal,data.action)),'记录回执');
  }
  return panel('模拟发布管理',
    group(...Object.keys(targets).map(scope=>button('发布至'+scope,()=>prepare(scope)))),
    list(['策略版本','目标类型','对象','终端','规则 / 指纹库','同步状态','操作'],
      releases.flatMap(release=>release.receipts.map(receipt=>({release,receipt}))),({release,receipt})=>[
        'v'+release.version,release.scope,targets[release.scope].find(([id])=>id===release.target)?.[1] || release.target,receipt.terminal,
        (rules.find(r=>r.id===release.rule)?.name || release.rule)+' / '+release.fingerprintVersion,
        receipt.status,receipt.status==='已同步'?'完成':button('记录策略回执',()=>receive(release,receipt))
      ]));
}
