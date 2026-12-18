'use strict';
const pages = {
  overview:'综合概览',terminal:'终端管理',assets:'资产与行为',channels:'通道管控',
  formats:'文件解析',rules:'内容识别',ai:'AI与智能体',policies:'安全策略',fde:'磁盘加密',
  drm:'文档权限',devices:'外设管理',audit:'日志审计',tests:'自动化测试',
  delivery:'系统设置与交付',matrix:'需求原型对照'
};
const req = window.REQUIREMENTS;
const api = window.DlpMock;
const {el,append,button,panel,group,link,table,form,details,list,download} = window.DlpUI;
const nav = document.getElementById('nav');
const field = (key,label,value='',options) => ({key,label,value,options});
const count = (key,label,value=0) => ({key,label,value,type:'number'});
const toggle = (key,label,value=false) => ({key,label,value,type:'checkbox'});
const terminalIds = () => api.list('terminals').map(t=>t.id);
const scopes = () => ['全部终端',...terminalIds()];
const channels = ['USB','即时通讯','邮件客户端','Webmail','浏览器','网盘','共享','FTP','Git','本地操作','AI客户端'];
const actions = ['审计','报警','阻断','放行'];
const update = (kind,data) => {
  if (['policies','rules','policyScenes','people','organizations'].includes(kind)) requireDemoAdmin();
  const item=api.save(kind,data);
  const category={policies:'策略',rules:'规则',policyScenes:'策略',people:'组织',organizations:'组织'}[kind];
  if (category) adminLog(category,item.name || item.id,data.id?'编辑配置':'创建配置');
  render();
  return item;
};
const operate = (action) => { const result = action(); render(); return result; };
const currentRoute = () => location.hash.slice(1).split('/')[0] || 'overview';
const itemLink = (route,id) => link(id,route+'/'+id);

for (const [route,title] of Object.entries(pages)) nav.append(link(title,route));

function overview() {
  const terminals = api.list('terminals');
  const events = api.list('events');
  const metrics = [
    ['已登记终端',terminals.length,'terminal'],['在线终端',terminals.filter(t=>t.status==='在线').length,'terminal'],
    ['模拟处置事件',events.length,'audit'],['需求基准',req.length,'matrix']
  ];
  const grid = append(el('div',null,'metrics'),...metrics.map(([name,value,route])=>
    append(el('div',null,'metric'),link(name,route),el('b',value))));
  const completed=req.filter(item=>item.prototype_status==='原型完成').length;
  const formal=req.filter(item=>item.formal_prerequisite).length;
  const completion=req.length?`${completed}/${req.length}（${+(100*completed/req.length).toFixed(2)}%）`:'0 项';
  const byChannel = Object.entries(events.reduce((total,event)=>{
    total[event.channel]=(total[event.channel]||0)+1;
    return total;
  },{}));
  return [grid,panel('需求核验进度',table(['范围','状态'],[
    ['原型完成',completion],['另列正式验收前置',formal+' 项']
  ]),link('查看需求原型对照','matrix')),panel('按通道统计',table(['通道','模拟事件数'],byChannel)),
    panel('演示入口',group(...['rules','policies','fde','drm','devices','tests'].map(k=>link(pages[k],k))))];
}
function terminals() {
  const rows=api.list('terminals').map((t,index)=>({
    name:t.id,ip:'192.0.2.'+(index+1), group:t.id==='DEMO-WIN-01'?'财务组':'研发组',...t
  }));
  return panel('设备状态',list(['设备编号','设备名称','模拟 IP','所属组','系统','架构','客户端','在线状态','最近通信','策略','操作'],
    rows,t=>[t.id,t.name,t.ip,t.group,t.os,t.arch,t.version,t.status,t.lastSeen,t.policy,
      button('模拟状态',()=>form('模拟状态同步',[
        field('status','终端状态',t.status,['在线','离线','异常'])
      ],p=>{
        requireDemoAdmin();
        const result=api.changeTerminal(t.id,p.status);
        return operate(()=>{adminLog('终端',t.id,'终端状态修改');return result;});
      },'同步'))],['财务组','研发组','在线','离线','异常']));
}
function devicePage() {
  function edit(device={}) {
    form(device.id?'编辑设备授权':'登记外设',[
      field('id','设备标识',device.id),
      field('category','设备类别',device.category || api.classes[0],api.classes),
      field('terminal','授权范围',device.terminal || '全部终端',scopes()),
      field('status','登记状态',device.status || '待授权',['待授权','已授权','已撤销']),
      field('access','类别动作权限',device.access || '该类全部动作',['该类全部动作','仅准入','仅类别首项动作'])
    ],data=>{
      if (device.id && device.id !== data.id) throw Error('登记后不能修改标识，请新增设备');
      if (!device.id && api.list('devices').some(entry=>entry.id===data.id)) throw Error('该设备标识已登记');
      update('devices',data);
      return api.event('外设',data.id,device.id?'更新授权':'登记设备','已记录',data.status,data.terminal);
    });
  }
  const simulate = () => form('模拟设备接入',[
    field('id','设备标识'),field('category','设备类别',api.classes[0],api.classes),
    field('terminal','接入终端',terminalIds()[0],terminalIds()),
    field('operation','模拟设备动作','接入',['接入',...new Set(Object.values(api.deviceOperations).flat())])
  ],p=>operate(()=>api.deviceAccess(p.id,p.category,p.terminal,p.operation)),'模拟接入');
  return panel('设备登记与准入',group(button('登记外设',()=>edit(),true),button('模拟设备接入',simulate)),
    table(['类别','允许配置的具体动作'],api.classes.map(category=>[category,api.deviceOperations[category].join('、')])),
    list(['设备标识','类别','范围','状态','动作授权','授权操作'],api.list('devices'),d=>
      [d.id,d.category,d.terminal,d.status,d.access || '该类全部动作',button('编辑授权',()=>edit(d))],api.classes));
}
function documents() {
  function edit(doc={}) {
    const rightFields = api.rights.map((right,i)=>toggle('right'+i,right,doc.rights?.includes(right) || (!doc.id&&i===0)));
    form(doc.id?'编辑文档授权':'新建文档授权',[
      field('name','虚构文档名称',doc.name),field('user','授权主体',doc.user || '演示用户'),
      ...rightFields,toggle('canManage','明确委托授权管理（仅可收紧阅读配额）',doc.canManage),count('readLimit','阅读次数上限（0 为不限）',doc.readLimit),
      count('duration','会话时长上限（分钟，0 为不限）',doc.duration),
      count('printLimit','打印次数上限（0 为不限）',doc.printLimit),
      field('destination','分发目标范围',doc.destination || '企业内部',['企业内部','指定合作方'])
    ],data=>{
      const rights = api.rights.filter((_,i)=>data['right'+i]);
      if (!rights.length) throw Error('至少授予一项权限');
      const {name,user,readLimit,duration,printLimit,destination,canManage} = data;
      update('documents',{id:doc.id,name,user,readLimit,duration,printLimit,rights,destination,canManage:canManage&&rights.includes('完全控制'),
        status:'生效',reads:doc.reads || 0,prints:doc.prints || 0});
    });
  }
  function use(doc) {
    form('模拟文档操作',[
      field('user','操作者',doc.user),field('operation','动作','阅读',api.rights.slice(0,-1)),
      count('elapsed','模拟会话已过分钟数',0),
      field('execution','模拟执行结果','成功',['成功','取消','失败']),
      field('destination','模拟分发目标',doc.destination || '企业内部',['企业内部','指定合作方','未知外部主体'])
    ],p=>operate(()=>api.documentAccess(doc.id,p.user,p.operation,p.elapsed,p.execution,p.destination)),'模拟操作');
  }
  return panel('文档与主体授权',button('新建文档授权',()=>edit(),true),
    el('p','完全控制涵盖五项业务操作。配额和会话时长仍有效；授权管理需独立委托，且只允许收紧阅读额度。','muted'),
    list(['文档','主体','权限','阅读','打印','状态','操作'],api.list('documents'),d=>
      [d.name,d.user,d.rights.join('、'),`${d.reads}/${d.readLimit || '不限'}`,
       `${d.prints}/${d.printLimit || '不限'}`,d.status,group(button('编辑授权',()=>edit(d)),
        button('模拟动作',()=>use(d)),button('验证授权管理边界',()=>form('模拟授权额度管理',[
          field('actor','演示委托主体',d.user),{...count('limit','收紧后的阅读配额',d.readLimit||1),min:1}
        ],data=>operate(()=>api.manageDocumentGrant(d.id,data.actor,data.limit)),'核验委托额度')),
        button('撤销',()=>form('撤销授权',[toggle('confirm','确认撤销')],({confirm})=>{
          if (!confirm) throw Error('请勾选确认撤销');
          update('documents',{id:d.id,status:'已撤销'});
          return api.event('文档权限',d.name,'撤销','已记录','主体授权已撤销');
        },'确认撤销')))],['生效','已撤销']));
}
function encryption() {
  function create() {
    form('申请磁盘加密',[
      field('terminal','终端',terminalIds()[0],terminalIds()),
      field('volume','演示磁盘标识','DEMO-C'),field('scope','范围','系统盘',['系统盘','数据盘','全磁盘']),
      field('owner','密钥责任人','演示安全员'),
      field('custody','模拟密钥保管方式','授权方托管',['授权方托管','站点保管'])
    ],data=>{
      if (api.list('disks').some(x=>x.terminal===data.terminal&&x.volume===data.volume)) throw Error('该终端已登记此磁盘');
      update('disks',{...data,status:'待审批加密',progress:0,recovery:'未授权'});
      return api.event('磁盘',data.volume,'申请加密','已记录','待审批加密',data.terminal);
    },'提交申请');
  }
  return panel('磁盘加解密与恢复',button('申请磁盘加密',create,true),
    el('p','加解密审批与进度为模拟。外部启动、重装和挂载场景仅判断对原受保护数据的明文读取。','muted'),
    list(['终端','磁盘','范围','状态','进度','保管与恢复授权','操作'],api.list('disks'),d=>{
      const [command] = api.diskTransitions[d.status];
      const commands = [button(command,()=>form(command,[field('role','演示操作者','审批员',['审批员','申请人']),
        toggle('confirmed','确认模拟操作')],({confirmed,role})=>{
        if (!confirmed) throw Error('请确认模拟操作');
        return operate(()=>api.diskCommand(d.id,command,role));
      },'确认'))];
      if (['已加密','待审批解密'].includes(d.status)) commands.push(
        button('授权恢复',()=>form('授权恢复 · '+d.owner,[field('role','演示操作者','审批员',['审批员','申请人']),
          field('recipient','模拟恢复主体','演示维护员'),field('ticket','模拟恢复工单','DEMO-RECOVERY'),
          toggle('confirmed','确认授权')],({confirmed,role,recipient,ticket})=>{
          if (!confirmed) throw Error('请确认授权');
          return operate(()=>api.diskCommand(d.id,'授权恢复',role,{recipient,ticket}));
        },'记录授权')));
      commands.push(button('验证保护场景',()=>form('模拟保护场景',[
        field('scenario','场景','PE / 外部启动',['PE / 外部启动','重装系统','跨设备挂载'])
      ],p=>operate(()=>api.diskScenario(d.id,p.scenario)),'模拟验证')));
      return [d.terminal,d.volume,d.scope,d.status,d.progress+'%',[d.owner,d.custody,d.recovery,d.recoveryTicket,d.recoveryRecipient].filter(Boolean).join(' · '),group(...commands)];
    }));
}
function rules() {
  const types = ['关键词','关键词对','模糊词','词典','正则','指纹','组合规则','分类分级','OCR'];
  function edit(rule={}) {
    form('内容规则配置',[
      field('name','规则名称',rule.name),field('type','类型',rule.type || types[0],types),
      field('pattern','虚构关键词或参数',rule.pattern || 'DEMO'),
      {...field('pair','关键词对的第二词',rule.pair),required:false},
      count('span','最大跨度（演示字符数）',rule.span),
      count('threshold','模糊阈值（演示 0–100）',rule.threshold),
      toggle('ignoreCase','英文忽略大小写',rule.ignoreCase)
    ],data=>{
      if (data.type === '关键词对' && !data.pair) throw Error('请填写第二个关键词');
      if (data.threshold > 100) throw Error('阈值必须在 0 至 100 之间');
      update('rules',{...data,id:rule.id});
    });
  }
  return panel('识别规则',button('新建内容规则',()=>edit(),true),
    el('p','规则参数用于确认配置界面。策略演示使用预设普通／违规样本。','muted'),
    list(['规则','类型','参数','第二词','跨度','阈值','忽略大小写','操作'],api.list('rules'),r=>
      [r.name,r.type,r.pattern,r.pair,r.span,r.threshold,r.ignoreCase?'是':'否',button('编辑',()=>edit(r))],types));
}
function policies() {
  const knownRules = api.list('rules').map(r=>[r.id,r.name]);
  function edit(policy={}) {
    if (auditDemoRole!=='管理员') return details('操作权限不足',[['原因','当前角色不可编辑策略']]);
    if (!knownRules.length) return details('配置前置条件',[['内容规则',link('先新建内容规则','rules')]]);
    form('安全策略配置',[
      field('name','策略名称',policy.name),field('terminal','适用终端',policy.terminal || scopes()[0],scopes()),
      field('channel','通道',policy.channel || channels[0],channels),
      field('rule','关联规则',policy.rule || knownRules[0][0],knownRules),
      field('action','处置方式',policy.action || actions[0],actions),
      count('priority','优先级（越小越优先）',policy.priority ?? 10),
      toggle('offline','允许模拟离线应用',policy.offline)
    ],data=>update('policies',{...data,id:policy.id,status:'草稿'}));
  }
  function simulate() {
    form('模拟终端操作',[
      field('terminal','终端',terminalIds()[0],terminalIds()),field('channel','通道',channels[0],channels),
      field('sample','样本','普通样本',['普通样本','违规样本'])
    ],p=>operate(()=>api.simulatePolicy(p.terminal,p.channel,p.sample)),'模拟外发');
  }
  return panel('策略编排及发布',
    group(button('新建策略',()=>edit(),true),button('模拟终端操作',simulate)),
    list(['策略','范围','通道','处置','优先级','版本','状态','操作'],api.list('policies'),p=>
      [p.name,p.terminal,p.channel,p.action,p.priority,p.version || '—',p.status,
       group(button('编辑',()=>edit(p)),button('模拟发布',()=>form('模拟发布至 '+p.terminal,[
         toggle('confirm','确认发布')
       ],data=>{
         requireDemoAdmin();
        if (!data.confirm) throw Error('请确认发布');
         return operate(()=>{const result=api.publish(p.id);adminLog('策略',p.name,'发布策略');return result;});
       },'发布')))],['草稿','已发布']));
}
function tests() {
  const presets = [['11.19','未登记设备拒绝','拒绝'],['11.05','未加密磁盘保护待确认','保护未确认'],
    ['11.09','未知主体阅读拒绝','拒绝']];
  function run() {
    form('运行演示用例',[
      field('id','用例',presets[0][0],presets.map(([id,name])=>[id,id+' · '+name])),
      field('terminal','环境',terminalIds()[0],terminalIds())
    ],p=>{
      const [id,name,expected] = presets.find(row=>row[0]===p.id);
      let event;
      if (id === '11.19') event = api.deviceAccess('FIXTURE-UNREGISTERED','USB移动存储',p.terminal);
      if (id === '11.05') event = api.event('磁盘','FIXTURE-UNENCRYPTED','验证保护场景','保护未确认','未加密演示夹具',p.terminal);
      if (id === '11.09') event = api.documentAccess('FIXTURE-NO-GRANT','未知主体','阅读',0);
      update('results',{requirement:id,name,expected,actual:event.outcome,terminal:p.terminal,
        result:event.outcome===expected?'模拟通过':'模拟失败',event:event.id,source:'模拟'});
      return event;
    },'模拟执行');
  }
  const results = api.list('results');
  return panel('用例与模拟报告',group(button('运行演示用例',run,true),
    button('导出模拟报告',()=>download('模拟测试报告.json',results))),
    table(['需求','用例','预期','状态'],presets.map(([id,name,expected])=>[
      itemLink('matrix',id),name,expected,results.find(r=>r.requirement===id)?.result || '未执行'
    ])),list(['需求','环境','预期','实际','结果','证据'],results,r=>[r.requirement,r.terminal,r.expected,r.actual,r.result,
      button('查看关联事件',()=>details('用例证据',[['事件编号',r.event],['审计',link('打开关联日志','audit/'+r.event)]]))]));
}

const catalogConfig = {
  assets:{title:'资产与行为',key:'assets',labels:['资产名称','资产分类','操作'],types:['终端','用户','应用','文件'],
    options:['打开','复制','编辑','删除','截屏','打印','外发','无法确认']},
  channels:{title:'通道适配矩阵',key:'channels',labels:['应用名称','通道','处置'],types:channels,options:actions},
  formats:{title:'格式及异常文件处理',key:'formats',labels:['文件格式','异常类型','处理方式'],
    types:['正常文件','嵌套文件','加密文件','扩展名与格式不符','解析失败'],options:['记录解析结果','记录异常','转人工确认']},
  ai:{title:'AI 产品与操作形态',key:'ai',labels:['产品名称','接入形态','操作范围'],types:['客户端','Web','CLI','API','智能体'],
    options:['上传','下载','拷贝','文本输入','文件读取','命令执行','工具调用']},
  delivery:{title:'系统配置及交付评审',key:'delivery',labels:['配置或交付项','类别','核对状态'],
    types:['管理员角色','组织范围','兼容性','部署方式','第三方依赖','交付材料'],options:['待确认','评审中','已记录']}
};
function catalog(route) {
  const c = catalogConfig[route];
  const related = req.filter(r=>r.route===route);
  const suggested = route==='formats' ? 'DOCX' : '';
  function edit(item={},requirement) {
    form('配置 · '+c.title,[
      field('name',c.labels[0],item.name || requirement?.title || suggested),
      field('type',c.labels[1],item.type || c.types[0],c.types),
      field('action',c.labels[2],item.action || c.options[0],c.options),
      field('system','系统或管理范围',item.system || 'Windows',['Windows','macOS','国产 Linux','管理平台']),
      {...field('version','应用或系统版本',item.version),required:false},
      field('requirement','关联指标',item.requirement || requirement?.id || '',[['','未指定'],...related.map(r=>[r.id,r.id+' '+r.title])]),
      {...field('note','配置备注',item.note),required:false}
    ].map(f=>f.key==='requirement'?{...f,required:false}:f),data=>update(c.key,{...data,id:item.id}));
  }
  function simulate(item) {
    form('记录演示结果',[
      field('terminal','模拟终端',terminalIds()[0],terminalIds()),
      field('result','场景结果','成功',['成功','失败','无法确认','待甲方确认']),
      {...field('reason','结果说明'),required:false}
    ],p=>operate(()=>api.event(c.title,item.name,item.action,p.result,p.reason || item.type,p.terminal)),'记录结果');
  }
  const id = location.hash.split('/')[1];
  const target = related.find(r=>r.id===id);
  return panel(c.title,group(button('新增配置',()=>edit({},target),true),
    route==='delivery'?link('查看全部需求','matrix'):link('查看模拟审计','audit')),
    target?el('p',target.id+' '+target.title,'notice'):el('p','可按系统、形态和需求编号登记演示配置。','muted'),
    list([...c.labels,'系统','版本','需求','操作'],api.list(c.key),item=>
      [item.name,item.type,item.action,item.system,item.version || '待确认',
        item.requirement?itemLink('matrix',item.requirement):'—',
        group(button('编辑',()=>edit(item)),button('记录演示结果',()=>simulate(item)))],c.types));
}
function matrix(route) {
  const id = location.hash.split('/')[1];
  const items = req.filter(x=>(route==='matrix'||x.route===route) && (!id||x.id===id));
  const headers = ['编号','指标','对应页面','原型状态','甲方状态','明细'];
  return panel('需求原型对照 · '+items.length+' 项',
    id?link('返回完整列表',route):el('p','按编号、指标或状态查询。','muted'),
    list(headers,items,r=>[r.id,r.title,link(r.menu,r.route+'/'+r.id),r.prototype_status,r.confirmation,
      button('查看要求与拆解',()=>details(r.id+' '+r.title,[
        ['原技术要求',el('pre',r.requirement)],['原正式验收标准',el('pre',r.acceptance)],
        ['页面描述',r.page_description || '待补'],['满足情况',r.satisfaction || '待复核'],['业务逻辑与指标拆解',el('pre',r.logic || '待拆解')],['浏览器验证',r.browser_check || '待测试'],['证据路径',r.evidence || '待补'],['模块截图',r.screenshot?Object.assign(el('a','打开流程截图'),{href:r.screenshot,target:'_blank',rel:'noopener'}):'—'],
        ['正式验收前置',r.formal_prerequisite || '按原验收标准与甲方确认记录核对'],
        ['正式研发状态','由主项目维护']
      ]))],route==='matrix'?[...new Set(items.map(x=>x.category))]:[]));
}
const renderers = {overview,terminal:()=>[terminals(),endpointProfilesPage(),terminalLifecyclePage(),enrollmentPage(),organizationPage(),releasePage()],assets:()=>[assetScenePage(),catalog('assets')],formats:formatPage,channels:()=>[channelScenePage(),catalog('channels')],delivery:()=>[deliveryReviewPage(),deliveryControlsPage(),deploymentGuidePage(),catalog('delivery')],ai:()=>[aiScenarioPage(),catalog('ai')],rules:()=>[rules(),ruleScenarioPanel(),dedicatedRulePage()],policies:()=>[policies(),policyScenePage(),policyProofPage()],fde:encryption,drm:documents,
  devices:devicePage,audit:()=>[audit(),governancePage(),Object.assign(auditManagementPage(),{id:'audit-admin-controls',hidden:auditDemoRole!=='管理员'})],tests:()=>[tests(),testLabPage(),testWorkspace()]};
function render() {
  const requested = currentRoute();
  const route = Object.hasOwn(pages,requested) ? requested : 'overview';
  document.getElementById('crumb').textContent = pages[route];
  for (const link of nav.children) {
    if (link.hash === '#'+route) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  const view = document.getElementById('view');
  view.replaceChildren(el('h1',pages[route]));
  const content = route==='matrix'?null:renderers[route]?.() || catalog(route);
  if (content) view.append(...[content].flat());
  const acceptance=route!=='matrix'?acceptanceFixturePage():null;
  if (acceptance) view.append(acceptance);
  if (route!=='overview') view.append(matrix(route));
}
window.addEventListener('hashchange',render);
render();
