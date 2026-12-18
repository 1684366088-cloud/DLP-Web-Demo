'use strict';

function aiEvidenceInputs(index,config) {
  const base=[
    field('interface','来源事件接口','按配置授权',['按配置授权','未授权','无可用接口']),
    field('observedMode','观测到的运行形态',config.mode),
    field('observedVersion','观测到的版本',config.version),
    field('task','合成任务编号','DEMO-TASK-1'),
    field('stage','业务接口反馈','成功',['成功','失败','只尝试','仅读取或选中','未知','接口异常']),
    field('object','合成观察对象','demo-safe.pdf'),
    field('target','合成目标服务','DEMO-AUTHORISED-SERVICE'),
    field('receipt','独立接收端观察','已取得',['已取得','未取得','未知']),
    field('finding','合成检测观察','普通',['普通','敏感','未获检测结果'])
  ];
  if (index<=41) base.push(field('observedAction','接口回报的业务动作',config.action,
    [...new Set([config.action,'未配置的内部工具调用'])]),
    field('instance','确认的模拟实例','DEMO-INSTANCE'));
  if (index===42) base.push(toggle('fieldsAvailable','接口可提供账号与任务',true),field('account','合成业务账号','DEMO-ACCOUNT'));
  if ([43,44].includes(index)) base.push(toggle('occurred','确有授权提交或输出事件',true),field('method','预设规则类别','关键词',['关键词','正则']));
  if ([45,46,47,48].includes(index)) base.push(field('format','识别到的真实格式',
    ({47:'PNG',48:'MP4'})[index] || 'PDF',['PDF','ZIP','PNG','JPG','MP4','WAV','TXT']));
  if (index===46) base.push(toggle('exists','目标端已确认落盘',true));
  if (index===47) base.push(toggle('imageFixture','授权、可解析的图像上传样本',true));
  if (index===48) base.push(field('fingerprint','完整合成指纹','FIXTURE-FP-MEDIA-1'));
  if (index===49) base.push(field('fileAction','文件操作','读取',['读取','创建','修改','删除']),
    toggle('inScope','位于受管业务目录',true));
  if ([50,51,52,53].includes(index)) {
    base.push(toggle('taskAuthorised','业务任务及观测字段处于授权范围',true),
      field('executionType',({50:'命令类别',51:'获准接口名称',52:'模拟工具名称',53:'模拟技能名称'})[index],'DEMO-APPROVED'));
  }
  if (index===50||index===51||index===52) base.push(toggle('hasRestricted','原事件含禁存字段，应固定脱敏',true));
  if ([55,56,57].includes(index)) base.push(field('rule','合成规则编号','DEMO-RULE-A'),
    field('ruleType','规则类别','关键词',['关键词','正则','完整指纹','密级']));
  if (index===57) base.push(toggle('before','已验证预操作回调',true));
  if (index===58) base.push(field('candidate','拟新增版本','DEMO-V2'),
    toggle('validated','已验证接口和能力样本'),toggle('accepted','已记录示例书面确认'));
  return base;
}
function evaluateAiEvidence(index,plan,product,input) {
  const result=(outcome,reason,fields={})=>({outcome,reason,fields});
  if (!plan.authorized||input.interface==='未授权') return result('未采集','接口或授权未确认');
  if (input.interface==='无可用接口') return result('不支持','已确认接口无该类结果');
  if (input.observedMode!==plan.mode||input.observedVersion!==plan.version) return result('待确认','观测形态或版本不匹配已选适配范围');
  if (input.stage==='接口异常') return result('无法确认','已授权接口本次未返回有效结果');
  const attrs={app:product,appVersion:plan.version,mode:plan.mode,target:input.target,
    actual:'未知',task:input.task,scope:plan.scope};
  const output=(outcome,reason,detail)=>result(outcome,reason,{...attrs,...detail});
  const hit=input.finding==='敏感';
  if (index<=41&&input.observedAction!==plan.action) return result('未采集','动作超出所选产品接口的授权范围');
  if (index===42) return output('已记录','按授权接口所给字段登记产品和启动形态',
    {account:input.fieldsAvailable?input.account:'未知',task:input.fieldsAvailable?input.task:'未知'});
  if ([43,44].includes(index)) {
    if (!input.occurred||input.stage!=='成功') return result('未采集','没有目标类型的已确认提交或输出事件');
    return output(hit?'报警':'已记录','仅验证授权事件的'+input.method+'合成观察；不采集历史会话',
      {evidenceSummary:'[合成脱敏摘要]',actual:index===44?'已输出，不认定外传':'已提交'});
  }
  if (index===46) {
    if (!input.exists||input.stage!=='成功') return output('无法确认','目标端未确认保存');
    return output('已记录','已观察到授权文件保存',{fileType:input.format,direction:'入站',actual:'成功'});
  }
  if ([49,50,51,52,53].includes(index)) {
    if (index===49&&!input.inScope || index!==49&&!input.taskAuthorised) return result('未采集','目录或业务任务不在授权范围');
    if (['仅读取或选中','只尝试','未知'].includes(input.stage)&&index!==49) {
      return output('无法确认','不能从文件访问或未完成的尝试推断调用');
    }
    return output(input.stage==='失败'?'失败':'已记录','只保留授权事件的最小业务字段，不推断外传',
      {actual:input.stage,aiOperation:input.fileAction || input.executionType,
        evidenceSummary:input.hasRestricted?'[含禁存字段，已脱敏]':undefined});
  }
  if (index===55||index===56) {
    if (input.finding==='未获检测结果') return output('无法判定','检测缺失不判为安全');
    return output(hit?'报警':'已审计','依据合成规则观察记录风险和业务结果',
      {rule:input.rule,classification:input.ruleType,risk:hit?'高':'低',evidenceSummary:'[合成摘要]',actual:input.stage});
  }
  if (index===57) {
    if (!plan.approved||!input.before) return output('待确认','预操作能力或产品形态未确认');
    if (hit&&input.receipt==='未取得') return output('模拟阻断','已验证前置能力与独立目标回执一致',{actual:'阻断',rule:input.rule});
    if (!hit&&input.receipt==='已取得'&&input.stage==='成功') return output('模拟放行','普通样本成功到达',{actual:'成功'});
    return output('无法确认','目标端回执与预期不一致，不标为已阻断或已放行');
  }
  if (index===58) {
    return output(input.validated&&input.accepted?'可进入模拟适配':'待评估',
      '候选版本 '+input.candidate+'；未自动修改现有授权配置');
  }
  if (input.stage==='仅读取或选中') return output('不构成外传','仅获取本地文件观察，不是传输记录');
  if (input.stage==='只尝试') return output('尝试','尚未有目标端回执');
  if (input.stage==='失败') return output('失败','业务接口报告失败',{actual:'失败'});
  const upload=[45,47,48,54].includes(index)||index<=41&&plan.action==='文件上传';
  if (upload&&(input.receipt!=='已取得'||input.stage==='未知')) return output('无法确认','目标端未独立确认收到文件');
  if (index===47&&(!input.imageFixture||!['PNG','JPG'].includes(input.format))) return output('不适用','不采集界面，只覆盖授权图片上传样本');
  if (index===48&&!['WAV','MP4'].includes(input.format)) return output('不适用','无合成音视频指纹适配');
  if (input.finding==='未获检测结果') return output('无法判定','无合成检测观察');
  const details={fileType:input.format,actual:'成功',direction:upload?'出站':undefined,aiInstance:input.instance};
  if (index===48) details.fileFingerprint=input.fingerprint;
  if (index===47) details.evidenceSummary='[合成 OCR 脱敏观察]';
  return output(hit?'报警':'已记录',hit?'按授权范围复用合成规则检测':'按已确认接口记录最小字段',details);
}
function aiEvidenceFlow(requirement,plan,profile) {
  if (!plan) return details('请先保存适配配置',[['适配项',requirement.id]]);
  const index=Number(requirement.id.split('.')[1]);
  form('AI 接口专项核对 · '+requirement.id,aiEvidenceInputs(index,plan),input=>{
    const result=evaluateAiEvidence(index,plan,profile.product,input);
    const event=api.event('AI与智能体',result.outcome==='未采集'?'未收集':input.object,
      requirement.id+' '+plan.action,result.outcome,result.reason);
    const stored=api.save('events',{id:event.id,...result.fields});
    if(index===58&&['可进入模拟适配','待评估'].includes(result.outcome)) {
      api.save('aiCandidates',{requirement:requirement.id,baseline:plan.version,version:input.candidate,
        mode:plan.mode,scope:plan.scope,result:result.outcome,eventId:event.id});
    }
    api.save('aiRuns',{requirement:requirement.id,eventId:event.id,outcome:stored.outcome,reason:stored.reason,
      profile:profile.product,mode:plan.mode,action:plan.action});
    render();
    return stored;
  },'执行 AI 证据校验');
}
