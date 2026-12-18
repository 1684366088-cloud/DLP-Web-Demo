'use strict';

let auditDemoRole = '管理员';
const auditRisk = ['高','中','低','未知'];
const auditStatuses = ['未处理','处理中','已关闭'];
function auditFixtures() {
  const current = new Date();
  const time = offset=>new Date(current.getTime()-offset*86400_000).toISOString();
  const common = {channel:'邮件',operation:'发送',direction:'出站',actor:'演示用户',terminal:'DEMO-WIN-01',
    department:'演示部门',terminalName:'演示员工电脑',terminalIp:'192.0.2.1',osVersion:'Windows 11 DEMO',account:'DEMO-ACCOUNT',
    app:'演示邮件',appVersion:'DEMO-V1',process:'DEMO-PROCESS',mode:'客户端',fileType:'PDF',
    fileSize:2048,fileFingerprint:'FIXTURE-FP-1',filePath:'DEMO/附件.pdf',fileCreated:time(2),fileModified:time(1),
    containerPath:'DEMO-ARCHIVE.zip/附件.pdf',sourceLocation:'DEMO-业务目录',target:'demo.example',
    policy:'演示外发策略',rule:'演示规则A',classification:'内部',evidenceFingerprint:'FIXTURE-EVIDENCE',
    evidenceSummary:'已脱敏演示摘要',source:'模拟',time:time(0),fixture:true};
  return [
    {...common,id:'AUDIT-FIXTURE-HIGH',object:'演示违规.pdf',risk:'高',outcome:'报警',actual:'成功'},
    {...common,id:'AUDIT-FIXTURE-LOW',object:'演示正常.pdf',risk:'低',outcome:'放行',actual:'成功'},
    {...common,id:'AUDIT-FIXTURE-OLD',object:'历史演示.pdf',risk:'高',outcome:'阻断',actual:'阻断',time:time(90)},
    {...common,id:'AUDIT-FIXTURE-PENDING',object:'离线演示.pdf',risk:'中',outcome:'审计',actual:'未知',syncStatus:'待补传',time:time(90)}
  ];
}
function downloadAuditCsv(records) {
  const escape = value=>{
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]/.test(text)) text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  };
  const rows=[['事件编号','时间','通道','等级','处置动作','业务结果','处理状态','同步状态'],
    ...records.map(event=>[event.id,event.time,event.channel,event.risk,event.outcome,event.actual,event.handling,event.syncStatus])];
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  Object.assign(el('a'),{href:url,download:'筛选审计记录.csv'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function audit() {
  const source = api.list('events').map(event=>({
    handling:'未处理',risk:'未知',actual:'未知',syncStatus:'已上传',...event
  }));
  const id = location.hash.split('/')[1];
  const direct = id && !/^8\.\d+$/.test(id);
  const events = direct?source.filter(event=>event.id===id):source;
  const role = DlpUI.control({key:'auditRole',label:'审计演示角色',options:['管理员','审计查看员','未授权访客'],value:auditDemoRole});
  const state = {};
  const filtered = ()=>events.filter(event=>Object.entries(state).every(([key,value])=>{
    if (!value) return true;
    if (key==='from') return event.time >= value;
    if (key==='to') return event.time.slice(0,10) <= value;
    return String(event[key] || '').toLowerCase()===value.toLowerCase();
  }));
  const content=el('div');
  const tools=group(role);
  const allowed = ()=>role.value!=='未授权访客';
  const manager = ()=>role.value==='管理员';
  role.onchange=()=>{
    auditDemoRole=role.value;
    render();
  };
  const labels=[['from','起始日期'],['to','截止日期'],['id','事件编号'],['channel','审计通道'],['app','审计应用'],
    ['terminal','审计终端'],['actor','审计主体'],['rule','命中规则'],['risk','风险等级'],['handling','处置状态']];
  const advanced=group();
  for (const [key,label] of labels) {
    const choices=key==='risk'?auditRisk:key==='handling'?auditStatuses:
      key==='channel'?[...new Set(events.map(e=>e.channel))]:null;
    const input=DlpUI.control({key,label,value:'',required:false,
      type:['from','to'].includes(key)?'date':'text',options:choices?[['','全部'],...choices]:undefined});
    input.onchange=()=>{state[key]=input.value.trim();refresh();};
    advanced.append(append(el('label',label),input));
  }
  const setDetails=event=>details('事件详情',[
    ['编号',event.id],['来源',event.source],['主体',event.actor || '未知'],['终端',event.terminal || '未知'],
    ['时间',event.time],['同步状态',event.syncStatus],['上传时间',event.uploadedAt || '待补传'],['最近尝试',event.lastAttemptAt || '—'],
    ['终端名称 / IP / 系统',[event.terminalName,event.terminalIp,event.osVersion].map(value=>value || '未知').join(' / ')],
    ['部门 / 授权业务账号',[event.department,event.account].map(value=>value || '未知').join(' / ')],
    ['应用 / 版本 / 进程 / 形态',[event.app,event.appVersion,event.process,event.mode].map(value=>value || '未知').join(' / ')],
    ['方向 / 来源 / 目标',[event.direction,event.sourceLocation,event.target].map(value=>value || '未知').join(' / ')],
    ['文件名 / 类型 / 大小 / 指纹',event.fileType?[event.object,event.fileType,event.fileSize,event.fileFingerprint].join(' / '):'不适用'],
    ['文件路径 / 容器路径',event.fileType?[event.filePath,event.containerPath].map(v=>v || '未知').join(' / '):'不适用'],
    ['文件创建 / 修改',event.fileType?[event.fileCreated,event.fileModified].map(v=>v || '未知').join(' / '):'不适用'],
    ['策略 / 规则 / 分类',[event.policy,event.rule,event.classification].map(value=>value || '未知').join(' / ')],
    ['资产设备标识',event.deviceIdentifier || '不适用'],['应用组',event.appGroup || '不适用'],
    ['打印任务 / 打印机 / 方式',event.printJob?[event.printJob,event.printer,event.printMode].join(' / '):'不适用'],
    ['授权截图事件',event.captureId || '不适用'],['目标端观察',event.targetObservation || '未提供'],
    ['发件人 / 主题 / 附件',event.mailSender?[event.mailSender,event.mailSubject,event.mailAttachment].join(' / '):'不适用'],
    ['附件逐项观察',event.attachments?.map(item=>[item.name,item.format,item.bytes,item.finding].join(' / ')).join('；') || '不适用'],
    ['合成任务 / 调用类型 / 实例',[event.task,event.aiOperation,event.aiInstance].filter(Boolean).join(' / ') || '不适用'],
    ['风险等级',event.risk],['处置动作',event.outcome],['业务结果',event.actual],['处置原因',event.reason],['处理备注',event.note || '—']
  ]);
  function manage(event) {
    if (!manager()) throw Error('角色无权处置');
    form('记录处置',[
      field('handling','更新处置状态',event.handling,auditStatuses),field('note','处置备注',event.note)
    ],data=>api.handleAuditEvent(event.id,data,role.value) && render());
  }
  function evidence(event) {
    const entries=manager()
      ? [['演示指纹',event.evidenceFingerprint || '无授权指纹'],['脱敏摘要',event.evidenceSummary || '无授权摘要']]
      : [['证据状态','当前角色无权预览证据']];
    details('脱敏证据',entries);
  }
  function metrics(records) {
    const daily = new Map();
    for (const event of records) {
      const date = event.time?.slice(0,10) || '未知';
      const key = [date,event.channel,event.risk].join('\t');
      daily.set(key,(daily.get(key)||0)+1);
    }
    return table(['日期','通道','风险等级','事件数'],[...daily].sort(([a],[b])=>b.localeCompare(a)).map(([key,count])=>[...key.split('\t'),count]));
  }
  function retention() {
    form('模拟保留策略',[
      count('days','保留期（天）',30),field('handling','清理的处置状态','未处理',auditStatuses),
      field('mode','执行方式','仅预览',['仅预览','确认清理'])
    ],data=>{
      const affected=api.retainAuditFixtures(data,role.value);
      render();
      return {operation:data.mode,outcome:data.mode==='仅预览'?'预览完成':'清理完成',reason:'符合范围 '+affected+' 条；待补传及业务事件保留',source:'模拟'};
    },'执行保留策略');
  }
  function refresh() {
    if (!allowed()) {
      content.replaceChildren(el('p','无权查询审计记录。','notice'));
      return;
    }
    const rows=filtered();
    let visibleRows=rows;
    const commands=group(button('查看日期与风险汇总',()=>details('筛选范围汇总', [['总数',visibleRows.length],['分组明细',metrics(visibleRows)]])));
    if (manager()) commands.append(
      button('导出筛选 CSV',()=>downloadAuditCsv(visibleRows)),
      button('载入审计验证样本',()=>{auditFixtures().forEach(api.ingestAuditEvent);render();}),
      button('配置保留期',retention)
    );
    content.replaceChildren(advanced,commands,list(
      ['时间','通道','对象','动作','结果','同步','处置'],rows,event=>[
        event.time,event.channel,event.object,event.operation,event.outcome,event.syncStatus,group(
          button('查看详情',()=>setDetails(event)),
          ...(manager()?[button('添加处置备注',()=>manage(event))]:[]),
          ...(manager()&&event.fixture&&['待补传','补传失败'].includes(event.syncStatus)?[
            button('重试日志补传',()=>form('模拟补传结果',[
              field('action','模拟网络结果','成功',['成功','失败'])
            ],data=>operate(()=>api.retryAuditFixture(event.id,data.action,role.value)),'记录同步结果'))
          ]:[]),
          button('证据预览',()=>evidence(event)))
      ],[...new Set(rows.map(e=>e.outcome))],records=>{visibleRows=records;}
    ));
  }
  refresh();
  return panel('操作与风险日志',tools,direct?link('查看全部日志','audit'):el('span'),content);
}
