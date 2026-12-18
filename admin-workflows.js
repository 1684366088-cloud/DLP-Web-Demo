'use strict';

const libraryKinds=['关键词','词典','正则','指纹','组合'];
const adminPolicyKinds=['规则组','策略'];
const discoveredFiles=[
  {path:'/企业资料/演示合同.pdf',keyword:'合同',fingerprint:'DEMO-FP-1',category:'内部'},
  {path:'/企业资料/公开说明.pdf',keyword:'公开',fingerprint:'DEMO-FP-2',category:'公开'},
  {path:'/企业资料/排除/演示合同.pdf',keyword:'合同',fingerprint:'DEMO-FP-1',category:'内部'},
  {path:'/非授权/演示合同.pdf',keyword:'合同',fingerprint:'DEMO-FP-1',category:'内部'}
];
function requireDemoAdmin() {
  if (auditDemoRole!=='管理员') throw Error('当前演示角色无权编辑策略或管理配置');
}
function adminLog(category,object,action,outcome='已记录',reason='演示管理操作') {
  const event=api.event('管理审计',object,action,outcome,reason,'—',auditDemoRole);
  return api.save('events',{id:event.id,adminCategory:category,risk:outcome==='失败'?'高':'低'});
}
function governancePage() {
  const id=location.hash.split('/')[1];
  if (!['8.03','8.04','8.06','8.10','8.11','8.12','8.13'].includes(id)) return el('span');
  if (id==='8.03') return roleWorkflow();
  if (auditDemoRole!=='管理员') return el('span');
  if (id==='8.04') return policyRegistry();
  if (id==='8.06') return ruleLibrary();
  if (id==='8.10') return managerJournal();
  if (id==='8.11') return backupWorkflow();
  if (id==='8.12') return discoveryWorkflow();
  return connectorWorkflow();
}
function roleWorkflow() {
  return panel('演示身份与权限',
    table(['角色','策略配置','日志读取','导出'],[
      ['管理员','可编辑','可读取','可导出'],['审计查看员','拒绝','可读取','拒绝'],['未授权访客','拒绝','拒绝','拒绝']
    ]),
    button('模拟管理登录',()=>form('模拟管理登录',[
      field('identity','演示身份','管理员',['管理员','审计查看员','未授权访客'])
    ],data=>{
      auditDemoRole=data.identity;
      adminLog('身份',data.identity,'模拟管理登录');
      render();
    },'进入演示角色')),
    link('打开策略页验证操作权限','policies'));
}
function policyRegistry() {
  const records=api.list('policyRegistry');
  function edit(record={}) {
    requireDemoAdmin();
    form('策略与规则组资料',[
      field('kind','记录类型',record.kind || '规则组',adminPolicyKinds),
      field('name','管理名称',record.name),field('category','策略分类',record.category || '演示分类'),
      field('condition','检测条件',record.condition || '匹配演示标记'),
      field('terminal','适用终端',record.terminal || scopes()[0],scopes()),
      field('channel','适用通道',record.channel || channels[0],channels),
      field('response','处置动作',record.response || actions[0],actions),
      count('priority','策略优先级',record.priority ?? 10)
    ],data=>{
      requireDemoAdmin();
      if (records.some(row=>row.id!==record.id&&row.kind===data.kind&&row.name===data.name)) throw Error('相同类型的名称已登记');
      api.save('policyRegistry',{...data,id:record.id,enabled:record.enabled ?? true});
      adminLog('策略',data.name,record.id?'编辑策略或组':'创建策略或组');
      render();
    });
  }
  function change(record,action) {
    requireDemoAdmin();
    if (action==='删除') {
      form('确认删除管理记录',[toggle('approved','确认删除')],data=>{
        if (!data.approved) throw Error('请确认');
        api.removeAdminEntry('policyRegistry',record.id);
        adminLog('策略',record.name,'删除策略或组');
        render();
      },'删除记录');
      return;
    }
    api.save('policyRegistry',{id:record.id,enabled:!record.enabled});
    adminLog('策略',record.name,action+'策略或组');
    render();
  }
  function evaluate() {
    form('核验已启用策略',[
      field('category','事件分类','演示分类'),field('terminal','事件终端',terminalIds()[0],terminalIds()),
      field('channel','事件通道',channels[0],channels),field('condition','事件检测条件','匹配演示标记')
    ],data=>{
      const winner=records.filter(p=>p.enabled&&p.kind==='策略'&&p.category===data.category&&
        p.channel===data.channel&&p.condition===data.condition&&(p.terminal==='全部终端'||p.terminal===data.terminal))
        .sort((a,b)=>a.priority-b.priority)[0];
      return operate(()=>api.event('安全策略',data.category,'统一策略核验',winner?.response || '放行',
        winner?'命中 '+winner.name:'无启用的适用策略',data.terminal));
    },'核验策略');
  }
  return panel('统一策略与规则组',group(button('新增策略或组',()=>edit()),button('核验启用策略',evaluate)),
    table(['类型','名称','分类','条件','范围','通道','优先级','启用','管理'],records.map(x=>[
      x.kind,x.name,x.category,x.condition,x.terminal,x.channel,x.priority,x.enabled?'已启用':'已停用',
      group(button('编辑记录',()=>edit(x)),button(x.enabled?'停用记录':'启用记录',()=>change(x,x.enabled?'停用':'启用')),
        button('删除记录',()=>change(x,'删除')))
    ])));
}
function ruleLibrary() {
  const records=api.list('libraryEntries');
  const versions=api.list('libraryVersions');
  function edit(record={}) {
    form(record.id?'编辑库条目':'新增或导入库条目',[
      field('kind','库条目类型',record.kind || libraryKinds[0],libraryKinds),
      field('value',record.id?'条目内容':'条目内容（批量用逗号分隔）',record.value)
    ],data=>{
      requireDemoAdmin();
      const values=record.id?[data.value]:[...new Set(data.value.split(/[,，]/).map(s=>s.trim()).filter(Boolean))];
      if (!values.length) throw Error('请输入有效模拟条目');
      for (const value of values) {
        if (records.some(x=>x.id!==record.id&&x.kind===data.kind&&x.value===value)) continue;
        api.save('libraryEntries',{id:record.id,kind:data.kind,value});
      }
      adminLog('规则库',data.kind,record.id?'修改库条目':'新增或批量导入库条目');
      render();
    },'保存条目');
  }
  function publishLibrary() {
    form('发布规则库快照',[
      field('terminal','接收终端',terminalIds()[0],terminalIds()),
      field('tag','发布标签','DEMO-LIB')
    ],data=>{
      requireDemoAdmin();
      const terminal=api.list('terminals').find(x=>x.id===data.terminal);
      if (terminal.status!=='在线') throw Error('终端离线，不能确认库生效');
      if (!records.length) throw Error('没有可发布条目');
      const version=1+Math.max(0,...versions.map(x=>x.version));
      const snapshot=api.save('libraryVersions',{...data,version,entries:records,time:new Date().toISOString()});
      api.save('terminals',{id:terminal.id,ruleLibraryVersion:snapshot.id});
      adminLog('规则库',data.tag,'发布库版本','已记录','终端已接收 v'+version);
      render();
    },'发布并模拟接收');
  }
  function verify() {
    form('核验终端已接收版本',[
      field('terminal','核验终端',terminalIds()[0],terminalIds()),
      field('kind','模拟条目类型',libraryKinds[0],libraryKinds),
      field('value','模拟观察值','DEMO')
    ],data=>{
      const terminal=api.list('terminals').find(x=>x.id===data.terminal);
      const active=versions.find(x=>x.id===terminal.ruleLibraryVersion);
      const matched=active?.entries.some(x=>x.kind===data.kind&&x.value===data.value);
      return operate(()=>api.event('内容识别',data.terminal,'库版本核验',matched?'模拟命中':'未命中',
        active?'以终端快照 v'+active.version+' 核验':'未收到版本',data.terminal));
    },'验证库快照');
  }
  return panel('规则库条目与版本',group(button('新增或导入条目',()=>edit()),button('发布库版本',publishLibrary),button('核验终端规则库',verify)),
    table(['条目类型','内容','操作'],records.map(x=>[x.kind,x.value,group(button('编辑库条目',()=>edit(x)),
      button('移除库条目',()=>{requireDemoAdmin();api.removeAdminEntry('libraryEntries',x.id);adminLog('规则库',x.kind,'删除库条目');render();}))])),
    table(['版本','标签','终端','发布时间','条目数'],versions.map(x=>['v'+x.version,x.tag,x.terminal,x.time,x.entries.length])));
}
function managerJournal() {
  const entries=api.list('events').filter(x=>x.adminCategory);
  const area=el('div');
  function apply(input={}) {
    const rows=entries.filter(x=>(!input.actor||input.actor===x.actor)&&(!input.kind||input.kind===x.adminCategory)
      &&(!input.risk||input.risk===x.risk)&&(!input.date||x.time.slice(0,10)===input.date));
    area.replaceChildren(table(['主体','类别','行为','时间','结果','等级'],rows.map(x=>[
      x.actor,x.adminCategory,x.operation,x.time,x.outcome,x.risk
    ])));
  }
  apply();
  return panel('管理员操作日志',button('筛选管理员操作',()=>form('筛选管理员操作',[
    {...field('actor','管理主体'),required:false},{...field('kind','行为类别'),required:false},
    {...field('risk','操作等级','',[['','全部'],'低','高']),required:false},
    {...field('date','发生日期'),type:'date',required:false}
  ],data=>apply(data),'应用筛选')),area);
}
function backupWorkflow() {
  const backups=api.list('configurationBackups').filter(x=>x.name);
  function create() {
    form('备份演示配置及数据',[field('name','备份名称','演示备份')],data=>{
      requireDemoAdmin();
      api.backupConfiguration(data.name);
      adminLog('配置',data.name,'手动配置备份');
      render();
    },'创建备份');
  }
  return panel('演示数据备份和恢复',button('创建手动备份',create),
    table(['备份批次','时间','范围','操作'],backups.map(item=>[item.name,item.time,Object.keys(item.data).join('、'),
      button('恢复此备份',()=>form('恢复演示数据',[toggle('confirmed','确认覆盖当前模拟配置及数据')],data=>{
        requireDemoAdmin();
        if (!data.confirmed) throw Error('需要明确确认恢复范围');
        api.restoreConfiguration(item.id);
        return operate(()=>adminLog('配置',item.name,'手动恢复','已恢复'));
      },'确认恢复'))])));
}
function discoveryWorkflow() {
  const prefixes=(child,parent)=>child===parent||child.startsWith(parent+'/');
  return panel('授权范围数据发现',button('创建合成发现任务',()=>form('发现任务条件',[
    field('root','授权目录','/企业资料',['/企业资料','/非授权']),
    field('excluded','排除目录','/企业资料/排除'),
    {...field('due','计划时间',new Date().toISOString().slice(0,16)),type:'datetime-local'},
    field('kind','发现规则','keyword',[['keyword','关键词'],['fingerprint','指纹'],['category','分类']]),
    field('value','合成目标值','合同'),toggle('authorized','数据所有方已授权',true)
  ],config=>{
    requireDemoAdmin();
    if (!config.authorized || config.root!=='/企业资料') return operate(()=>adminLog('数据发现',config.root,'范围检查','拒绝','非授权目录未采集'));
    if (Date.parse(config.due)>Date.now()) {
      api.save('discoveryRuns',{...config,status:'等待计划时间',matches:[]});
      return operate(()=>adminLog('数据发现',config.root,'等待计划时间'));
    }
    const matches=discoveredFiles.filter(file=>prefixes(file.path,config.root)&&!prefixes(file.path,config.excluded)&&
      file[config.kind]===config.value);
    for (const match of matches) api.event('数据发现',match.path,'发现命中上报','已记录','合成规则 '+config.kind);
    api.save('discoveryRuns',{...config,status:'已完成',matches:matches.map(file=>file.path)});
    return operate(()=>adminLog('数据发现',config.root,'模拟扫描','已完成','命中 '+matches.length+' 条'));
  },'运行发现任务')),
  table(['授权目录','规则','计划时间','状态','命中'],api.list('discoveryRuns').map(run=>[
    run.root,run.kind,run.due,run.status,run.matches.join('、') || '无'
  ])));
}
function connectorWorkflow() {
  return panel('第三方接口本地适配演示',button('验证本地连接样本',()=>form('授权接口与协议',[
    field('kind','接口类型','AD/LDAP',['AD/LDAP','Syslog']),
    field('protocol','协议','LDAPS',['LDAPS','Syslog TLS']),
    field('profile','演示服务编号','FIXTURE-SERVICE'),
    toggle('authorised','接口字段与范围已获演示授权',true),
    toggle('fail','模拟接口失败')
  ],input=>{
    requireDemoAdmin();
    const expected=input.kind==='AD/LDAP'?'LDAPS':'Syslog TLS';
    const status=!input.authorised?'拒绝':input.fail||input.protocol!==expected?'失败':'模拟成功';
    const fields=input.kind==='AD/LDAP'?['account','department']:['eventId','time','outcome'];
    const event=adminLog('集成',input.profile,input.kind,status,status==='模拟成功'?fields.join('、'):'未同步数据');
    api.save('connectorRuns',{...input,status,fields:status==='模拟成功'?fields:[],eventId:event.id});
    render();
    return event;
  },'运行本地适配')),
  table(['服务编号','类型','协议','结果','授权字段'],api.list('connectorRuns').map(x=>[x.profile,x.kind,x.protocol,x.status,x.fields.join('、')])));
}
