'use strict';

function enrollmentPage() {
  if (location.hash.split('/')[1]!=='1.04') return el('span');
  const rows=api.list('terminals').filter(row=>row.enrolledDemo);
  function enroll() {
    form('登记三类模拟终端',[
      field('id','唯一设备编号'),field('name','模拟机器名称'),field('os','候选系统','Windows',['Windows','macOS','国产 Linux']),
      field('osVersion','模拟系统构建号','DEMO-1'),field('arch','处理器架构','x64',['x64','arm64']),
      field('group','业务组','演示接入组'),field('profile','兼容清单条目','DEMO-COMPAT'),toggle('verified','该合成终端已获接入授权',true)
    ],data=>{
      requireDemoAdmin();
      if (!data.verified) throw Error('模拟终端未获登记授权');
      if (api.list('terminals').some(row=>row.id===data.id)) throw Error('设备编号重复');
      api.save('terminals',{...data,installed:true,enrolledDemo:true,version:'DEMO-CLIENT',status:'在线',
        lastSeen:new Date().toISOString()});
      return operate(()=>api.event('终端',data.id,'模拟终端注册','已登记',data.os+' · '+data.profile,data.id));
    },'登记模拟终端');
  }
  return panel('统一终端接入',
    group(button('新增接入终端',enroll),link('配置规则','rules'),link('风险日志','audit'),link('风险统计','overview'),link('自动化测试','tests/9.01')),
    table(['编号','名称','系统','状态','策略版本','兼容条目','事件'],rows.map(row=>[
      row.id,row.name,row.os+' / '+row.osVersion,row.status,row.policy,row.profile,
      button('发送合成风险事件',()=>form('提交合成终端风险',[
        field('sample','演示风险编号','FIXTURE-RISK')
      ],input=>operate(()=>api.event('终端',row.id,'模拟终端风险上报',
        '已记录','受控终端演示风险 '+input.sample,row.id)),'提交合成风险'))
    ])));
}
function deploymentGuidePage() {
  const id=location.hash.split('/')[1];
  if (!['10.01','10.08','10.09','10.14','10.18'].includes(id)) return el('span');
  const records=api.list('deliveryArtifacts').filter(row=>row.id.startsWith(id+':'));
  if (['10.01','10.08','10.09'].includes(id)) {
    return panel('原型部署与使用手册',
      table(['环节','原型操作','验证入口'],[
        ['部署','解压完整目录，保留 web 中全部脚本和样式；直接用浏览器打开 index.html。','本地文件入口'],
        ['首次配置','用全新浏览器配置文件查看演示环境，再登记模拟终端与兼容条目。',link('登记与接入','terminal/1.04')],
        ['升级 /回退','保留旧目录，将新版本解压到独立目录，先逐个验证终端及测试入口；失败则重新打开旧目录。',link('模拟备份与恢复','audit/8.11')],
        ['卸载','关闭原型页面并移走本次解压目录；共享浏览器存储需先备份，不提供客户端卸载程序。','仅适用于前端原型'],
        ['故障排查','若脚本未加载，重新核对完整目录；若模拟数据不可写，使用支持本地存储的浏览器配置文件。','浏览器与文件权限'],
        ['日常使用','登记终端、配置规则、确认下发、查看风险事件及导出测试报告。',link('测试验证','tests/9.10')]
      ]),
      group(link('策略配置','policies'),link('风险审计','audit'),link('终端状态','terminal')),
      el('p','无需外部数据库和 HTTP 服务；正式服务器、端口、代理、证书及真实终端另有交付条件。','muted'));
  }
  function register() {
    const resource=id==='10.14';
    const fields=[
      field('name',resource?'资源名称':'验收交付项'),
      field('owner',resource?'提供责任人':'验收责任人','演示负责人'),
      {...field('date',resource?'演示交付日期':'模拟验收日期','2026-12-18'),type:'date'}
    ];
    if (resource) fields.push(field('kind','资源类型','实体设备',['服务器','虚拟机','实体设备','测试账号','证书或授权']),
      field('access','获准用途','演示验收'),toggle('physical','用例要求实体设备',true),
      toggle('available','当前已有可用资源'),field('fallback','缺失时的处理方式','记录缺口并延后实体用例'));
    else fields.push(field('stage','验收范围','条件一期',['已选一期','条件一期','二期','另行报价']),
      field('caseRef','验收用例或交付引用','DEMO-ACCEPT'),
      toggle('passed','技术验证通过'),toggle('signed','双方已有模拟书面确认'),
      field('milestone','合同付款节点引用','由双方另行约定'));
    form(resource?'登记验收资源':'登记模拟验收范围',fields,data=>{
      const result=resource?data.physical&&data.kind==='虚拟机'?'不满足实体用例':data.available?'可用':'缺口待处理':
        ['二期','另行报价'].includes(data.stage)?'排除一期':data.signed&&(data.stage!=='条件一期'||data.passed)?'纳入一期样例':'待核验';
      update('deliveryArtifacts',{...data,id:id+':'+crypto.randomUUID(),result});
      return api.event('交付评审',data.name,'模拟交付条件核验',result,resource?data.fallback:data.milestone);
    },'保存并核对条件');
  }
  return panel('验收资源与范围记录',button('登记验收台账',register),
    table(['事项','责任人','日期','条件结果','处理说明'],records.map(row=>[row.name,row.owner,row.date,row.result,row.fallback||row.caseRef])));
}
