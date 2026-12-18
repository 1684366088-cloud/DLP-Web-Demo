'use strict';

const channelEvidenceIds=[2,3,4,5,6,7,9,10,11,12,13,14,15,16,17,18,19,22,23,24,25,26,27,28,29,30,31,32];
const channelSemantic=index=>index>=22&&index<=33?index-13:index;
const observedReceipts=['已收到','未收到','未知'];
const observedSources=['正常','命中','接口不可用'];
function channelEvidenceFields(index) {
  const semantic=channelSemantic(index);
  const base=[
    field('authority','授权接口','已授权',['已授权','未授权']),
    field('file','合成文件名称','demo.pdf'),
    count('bytes','合成文件字节',2048),
    field('format','识别真实类型','PDF',['PDF','DOCX','ZIP','PNG','TXT']),
    field('finding','预设检测观察','正常',observedSources),
    field('rule','匹配规则编号','FIXTURE-RULE-1'),
    field('target','目标标识','test@internal.example'),
    field('receipt','独立目标端观察','已收到',observedReceipts)
  ];
  if ([2,5].includes(semantic)) base.push(toggle('targetAvailable','接口提供目的对象',true));
  if (semantic===2) base.push(field('direction','文件传输方向','发送',['发送','接收']),toggle('receiveAuthorized','已确认接收接口',false),
    field('stage','传输阶段','完成',['完成','仅尝试','失败']));
  if ([3,11,12].includes(semantic)) base.push(field('signal','规则类别','关键词',
    semantic===3?['关键词','正则']:semantic===12?['关键词','正则','密级','指纹']:['关键词','正则','密级']));
  if ([4,14].includes(semantic)) base.push(field('image','图像观察','清晰印刷体',['清晰印刷体','低清晰度','不支持语言']));
  if (semantic===6) base.push(count('limit','单文件上限（字节）',1024),field('fileClass','文件密级','内部',['内部','公开','机密']));
  if ([7,17,18].includes(semantic)) base.push(field('detectionSource','命中所在位置',semantic===7?'文件':'附件',
    semantic===7?['文件','文本']:['正文','附件']),toggle('clientNotice','同时显示获授权终端提示'));
  if ([9,10,11,19].includes(semantic)) base.push(field('action','邮件业务动作','新建发送',['新建发送','回复','转发','接收']),
    toggle('sharedSend','回复转发复用已确认发送接口'),toggle('receiveAuthorized','接收日志已获授权'));
  if ([10,19].includes(semantic)) base.push(field('sender','发件业务账号','sender@internal.example'),
    field('subject','合成邮件主题','演示审批邮件'),toggle('mailFields','接口可提供必填字段',true),
    field('stage','传输阶段','完成',['完成','仅尝试','失败']),toggle('confirmedBlock','存在独立控制阻断记录'));
  if (semantic===12) base.push(field('secondFile','第二附件名称','sample.zip'),count('secondBytes','第二附件字节',512),
    field('secondFormat','第二附件真实类型','ZIP',['ZIP','PDF','PNG','DOCX']),
    field('secondFinding','第二附件观察','命中',observedSources));
  if (semantic===13) base.push(count('depth','附件嵌套层数',2),count('expanded','展开大小（MB）',2),
    count('objects','内部对象总数',3),field('remedy','超限或异常处置','报警',['报警','阻断','放行','审计']));
  if (semantic===15) base.push(field('allowed','授权外部例外名单','partner.example'),
    field('externalAction','未授权外部目标处置','报警',['审计','报警','阻断']));
  return base;
}
function evaluateChannelEvidence(index,config,input) {
  const semantic=channelSemantic(index);
  const result=(outcome,reason,fields={})=>({outcome,reason,fields});
  if (input.authority!=='已授权') return result('未采集','业务接口或事件未授权');
  const target=input.targetAvailable===false?'未知':input.target;
  const metadata={target,fileType:input.format,fileSize:input.bytes,direction:'出站',
    targetObservation:input.receipt,rule:input.finding==='命中'?input.rule:'不适用',
    classification:input.finding==='命中'?'敏感':'普通'};
  const output=(outcome,reason,fields)=>result(outcome,reason,{...metadata,...fields});
  const hit=input.finding==='命中';
  if (semantic===2) {
    if (input.direction==='接收'&&!input.receiveAuthorized) return result('未采集','接收接口尚未获得授权');
    const extra={direction:input.direction==='接收'?'入站':'出站'};
    if (input.stage==='失败') return output('失败','传输接口报告失败',extra);
    if (input.stage==='仅尝试') return output('尝试','只观察到发送或接收尝试',extra);
    if (input.receipt!=='已收到') return output('无法确认','目标端未确认送达',extra);
    return output('成功','传输完成且目标端确认；检测='+input.finding,extra);
  }
  if (semantic===5) return output('已记录',target==='未知'?'接口未提供对象；标记未知':'仅记录当前业务事件的授权接收标识');
  if (semantic===6) {
    const conditions={
      '单文件大小':input.bytes>input.limit,'真实格式':input.format==='ZIP',
      '关键词':hit,'密级':input.fileClass==='机密'
    };
    return output(conditions[config.choice]?'报警':'模拟放行','单文件 '+config.choice+' 条件'+(conditions[config.choice]?'命中':'未命中'));
  }
  if ([9,10,11,19].includes(semantic)) {
    if (input.action==='接收'&&!input.receiveAuthorized) return result('未采集','接收日志接口尚未授权');
    if (['回复','转发'].includes(input.action)&&!input.sharedSend) return output('待确认','该动作尚未确认复用已授权发送接口');
    if (semantic===9) return output('已记录','纳入已确认的邮件动作：'+input.action,{direction:input.action==='接收'?'入站':'出站'});
  }
  if ([10,19].includes(semantic)) {
    if (!input.mailFields) return output('无法确认','授权接口未提供约定必填字段',{target:'未知'});
    const actual=input.stage==='失败'?'失败':input.stage==='仅尝试'?'尝试':
      input.receipt==='已收到'?'成功':input.confirmedBlock&&input.receipt==='未收到'?'阻断':'未知';
    return output('已记录','记录授权邮件必填字段和独立业务结果',{mailSender:input.sender,
      mailSubject:input.subject,mailAttachment:input.file,actual,risk:hit?'高':'低'});
  }
  if (semantic===12) {
    const attachments=[
      {name:input.file,format:input.format,bytes:input.bytes,finding:input.finding},
      {name:input.secondFile,format:input.secondFormat,bytes:input.secondBytes,finding:input.secondFinding}
    ];
    const unknown=attachments.some(row=>row.finding==='接口不可用');
    const conflict=attachments.some(row=>row.finding==='命中');
    return output(unknown?'无法判定':conflict?'报警':'模拟放行',attachments.map(row=>row.name+'='+row.finding).join('；'),
      {attachments,rule:conflict?input.rule:'不适用',classification:conflict?'敏感':'普通'});
  }
  if (semantic===13) {
    const response=DlpFormatMock.simulate('4.21',{format:'ZIP',suffix:'zip',condition:input.finding==='接口不可用'?'损坏':'正常',
      depth:input.depth,size:input.bytes/1048576,expanded:input.expanded,objects:input.objects,
      remedy:input.remedy,variant:'ZIP → Office → ZIP'});
    return output(response.status==='未完整解析'?response.action:hit?'报警':'模拟放行',
      response.reason+'；'+response.path,{containerPath:config.choice,filePath:response.path});
  }
  if ([15,16].includes(semantic)) {
    const list=value=>value.toLowerCase().split(/[,，;]/).map(s=>s.trim()).filter(Boolean);
    const names=list(target);
    const matches=(key,values)=>values.includes(key)||values.includes(key.split('@')[1]);
    const primary=list(config.choice);
    if (semantic===16) return names.length&&names.every(name=>matches(name,primary))?
      output('白名单放行','所有目标匹配邮箱地址或域名名单，保留审计'):output(hit?'报警':'模拟放行','存在非名单目标，继续执行检测策略');
    const exceptions=list(input.allowed);
    if (names.length&&names.every(name=>matches(name,primary))) return output('内部','全部目标属于企业邮箱域名');
    if (names.length&&names.every(name=>matches(name,primary)||matches(name,exceptions))) return output('已授权外部','外部目标均在例外名单');
    return output(input.externalAction,'含未授权外部收件对象');
  }
  if ([4,14].includes(semantic)&&input.image!=='清晰印刷体') {
    return output('无法判定','OCR 未覆盖所选清晰度或语言，禁止把异常计为未命中');
  }
  if (input.finding==='接口不可用') return output('无法判定','未获得可用检测结果');
  if ([7,18].includes(semantic)) {
    if (!hit) return output(input.receipt==='已收到'?'模拟放行':'无法确认','普通样本须由独立目标观察确认',
      {actual:input.receipt==='已收到'?'成功':'未知'});
    if (!config.preControl||semantic===7&&input.detectionSource==='文本') {
      return output('报警','未验证该操作的发送前控制点',{actual:'未知'});
    }
    return output(input.receipt==='未收到'?'模拟阻断':'无法确认',
      '只有目标端确认未收到，才可记录为阻断；规则 '+input.rule,{actual:input.receipt==='未收到'?'阻断':'未知'});
  }
  return output(hit?'报警':'模拟放行',(hit?'合成检测命中规则 '+input.rule:'合成检测未命中')
    +(input.signal?' · '+input.signal:'')+(input.clientNotice?' · 演示终端提示已记录':''),
    {risk:hit?'高':'低'});
}
function channelDetailedCheck(index,selected,config) {
  if (!config) return details('请先保存该编号配置',[['指标',selected.id]]);
  form('通道证据专项 · '+selected.id,channelEvidenceFields(index),input=>{
    const result=evaluateChannelEvidence(index,config,input);
    const event=api.event('通道管控',result.outcome==='未采集'?'未收集':input.file,selected.id+' 专项场景',
      result.outcome,result.reason,'—',result.outcome==='未采集'?'未知':'演示提交人');
    const record=api.save('events',{id:event.id,...result.fields});
    api.save('channelRuns',{requirement:selected.id,eventId:event.id,outcome:record.outcome,reason:record.reason,
      target:record.target,choice:config.choice,form:config.form});
    render();
    return record;
  },'执行证据校验');
}
