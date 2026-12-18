'use strict';

window.DlpPolicyScenarios = (() => {
  const exceptions = ['加密','损坏','超限','未知格式','组件异常'];
  const specs = [
    ['策略范围','终端组 / 应用 / 通道','财务组 / 演示邮件 / 邮件','匹配策略范围','范围外'],
    ['内容条件','组合规则及属性','关键词 AND 真实格式','条件已匹配','条件未命中'],
    ['阈值条件','大小单位或命中口径','单文件 MB','超过阈值','未超过阈值'],
    ['黑白名单','指定应用、地址或域名','safe.example','名单命中','名单未命中'],
    ['优先级','冲突规则','低数字优先，冲突时演示阻断优先','多条命中','无可用策略'],
    ['仅审计','证据记录范围','文件、规则及业务结果','记录并放行','范围外'],
    ['风险报警','报警渠道','管理端风险事件','模拟报警','未命中'],
    ['主动阻断','系统 × 应用 × 动作','Windows / 演示应用 / 上传','模拟阻断','正常放行'],
    ['用户确认','用户提示语','请确认本次授权发送','确认后放行','取消操作'],
    ['外发审批','审批流程范围','邮件与 Webmail 已选发送动作','进入审批流程','审批未通过'],
    ['临时放行','许可目标及有效期口径','partner.example / 5 分钟','临时许可适用','许可无效'],
    ['累计外发','主体及统计时间窗口','演示用户 / 10 分钟','累计达到阈值','累计未达到阈值'],
    ['分类标签','标签及来源保留','内部 / 资料库','记录分类标签','缺少标签'],
    ['文件水印','水印文字及格式','演示文档 / 明水印','产生水印预览','格式不适用'],
    ['屏幕水印','文字、角度及透明度','演示用户 / 45° / 30%','产生水印预览','非敏感文件'],
    ['打印水印','水印文字及任务范围','演示打印 / PDF','产生水印预览','任务未授权'],
    ['文件加密','格式、授权主体及密钥责任人','PDF / 演示用户 / 安全岗','记录模拟加密','无加密权限'],
    ['异常处置','加密、损坏、未知、超限或组件异常','解析异常 / 记录失败原因','模拟异常处置','缺少异常策略']
  ];
  function evaluate(n,config,input) {
    const [,, ,positive,negative] = specs[n-1];
    if (input.scope==='无权限') return ['未执行','模拟角色无权执行本场景'];
    if (input.sample==='服务异常' && n!==18) return ['无法判定','模拟组件异常，无法验证操作结果'];
    if (input.sample==='普通样本' && [7,8,11,13,14,15,16,17].includes(n)) return ['正常放行','没有预设敏感命中'];
    if (n===3 || n===12) {
      return [input.measure>=config.threshold?positive:negative,'预设测量 '+input.measure+'，阈值 '+config.threshold];
    }
    if (n===4) {
      const allowed=config.criteria.trim().toLowerCase();
      const target=input.target.trim().toLowerCase();
      let actual=config.listKind==='邮箱域名'?target.split('@')[1] || target:target;
      if (config.listKind==='网站域名') {
        try { actual = new URL(target.includes('://')?target:'https://'+target).hostname; }
        catch { return [negative,'目标不是有效的网站地址']; }
      }
      const match=allowed===actual;
      return match?[positive,config.action==='白名单'?'白名单放行，仍记日志':'黑名单命中，记录模拟拒绝']:[negative,'继续基础策略'];
    }
    if (n===5) {
      if (input.sample==='普通样本') return [negative,'没有命中条件'];
      const order=['阻断','报警','审计','放行'];
      const choices=[{priority:config.priority,action:config.action},{priority:input.rivalPriority,action:input.rivalAction}];
      choices.sort((a,b)=>a.priority-b.priority||order.indexOf(a.action)-order.indexOf(b.action));
      return [positive,'本策略 '+config.priority+'/'+config.action+'；竞争策略 '+input.rivalPriority+'/'+input.rivalAction+'；最终响应：'+choices[0].action];
    }
    if (n===8 && !config.approved) return ['待确认','指定系统、应用及动作尚未确认预操作能力'];
    if (n===9 && input.mandatory) return ['模拟阻断','必须阻断的策略不受用户确认影响'];
    if (n===9 && !input.confirm) return [negative,'用户取消，业务未执行'];
    if ([10,11].includes(n)) {
      return ['转外发审批','请登记申请、审批后再重发；策略条件仍须匹配'];
    }
    if ([14,15,16].includes(n) && !config.approved) return [negative,'格式、窗口或打印任务范围未获确认'];
    if (n===17 && !config.approved) return [negative,'缺少授权对象或密钥责任确认'];
    if (n===18) return [positive,'检测失败（'+input.exception+'）；实际响应：'+(config['exception'+exceptions.indexOf(input.exception)] || '未配置')];
    return [positive,'演示输入与配置范围相符 · '+config.criteria];
  }
  return {specs,exceptions,evaluate};
})();

function policyScenePage() {
  const domain = window.DlpPolicyScenarios;
  const controls = window.DlpPolicyControls;
  const items = req.filter(item=>item.id.startsWith('7.'));
  const selected = items.find(item=>item.id===location.hash.split('/')[1]) || items[0];
  const n = Number(selected.id.split('.')[1]);
  const [title,label,example] = domain.specs[n-1];
  const config = api.list('policyScenes').find(row=>row.id===selected.id);
  const rows = api.list('policySceneRuns').filter(row=>row.requirement===selected.id);
  const scoped = controls.supported.includes(n);
  const picker = DlpUI.control({key:'policyRequirement',label:'策略指标',value:selected.id,
    options:items.map(item=>[item.id,item.id+' '+item.title])});
  picker.onchange=()=>{location.hash='policies/'+picker.value;};
  function configure() {
    if (scoped) return form('配置策略场景 · '+selected.id,controls.settings(n,config),data=>{
      controls.validate(n,data);
      update('policyScenes',{...data,id:selected.id});
    });
    const fields = [field('criteria',label,config?.criteria || example)];
    if ([4,5].includes(n)) fields.push(field('action','策略响应',config?.action || (n===4?'白名单':'阻断'),
      n===4?['白名单','黑名单']:['审计','报警','阻断','放行']));
    if (n===4) fields.push(field('listKind','名单对象类型',config?.listKind || '邮箱域名',['应用','邮箱地址','邮箱域名','网站域名']));
    if (n===18) for (const [i,error] of domain.exceptions.entries()) fields.push(field('exception'+i,error+'处置',config?.['exception'+i] || '报警',['审计','报警','阻断','放行']));
    if (n===5) fields.push(count('priority','本策略优先级',config?.priority ?? 10));
    if ([3,12].includes(n)) fields.push(count('threshold','触发阈值',config?.threshold ?? 10));
    if ([8,14,15,16,17].includes(n)) fields.push(toggle('approved','已确认适用条件（演示）',config?.approved));
    form('配置策略场景 · '+selected.id,fields,data=>update('policyScenes',{...data,id:selected.id}));
  }
  function run() {
    if (!config) return details('请先配置此策略场景',[['指标',selected.id]]);
    const fields = [field('scope','权限','已授权',['已授权','无权限']),
      field('sample','预设样本','违规样本',['违规样本','普通样本','服务异常'])];
    if (scoped) fields.push(...controls.inputs(n,config));
    if (n===4) fields.push(field('target','演示目的地址','safe.example'));
    if (n===5) fields.push(count('rivalPriority','竞争策略优先级',20),field('rivalAction','竞争策略响应','报警',['审计','报警','阻断','放行']));
    if (n===3) fields.push(count('measure','预设样本观测值',12));
    if (n===9) fields.push(toggle('confirm','用户确认发送',true),toggle('mandatory','必须阻断'));
    if (n===18) fields.push(field('exception','模拟解析失败类型','损坏',domain.exceptions));
    form('验证策略场景 · '+selected.id,fields,input=>{
      let outcome,reason,preview;
      if (scoped) {
        const result=controls.evaluate(n,config,input,n===12?api.list('outboundSamples'):[]);
        ({outcome,reason,preview}=result);
        if (result.entry) api.save('outboundSamples',result.entry);
      } else {
        [outcome,reason]=domain.evaluate(n,config,input);
      }
      const event = api.event('策略场景',title,'模拟策略判断',outcome,reason);
      api.save('policySceneRuns',{requirement:selected.id,eventId:event.id,title,outcome,reason,preview:preview?config:null});
      render();
      return event;
    },'执行策略判断');
  }
  return panel('策略条件和异常分支',group(picker,button('配置策略指标',configure,true),button('模拟策略判断',run)),
    [10,11].includes(n)?group(link('邮件客户端外发审批','channels/3.20'),
      link('Webmail 外发审批','channels/3.33')):el('span'),
    rows[0]?.preview?controls.preview(n,rows[0].preview):el('span'),
    list(['指标','处置','判定原因','审计'],rows,r=>[r.title,r.outcome,r.reason,link('关联审计','audit/'+r.eventId)]));
}
