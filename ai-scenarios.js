'use strict';

window.DlpAiScenarios = (() => {
  const productGroups = [
    {range:[1,14],modes:['Web','桌面客户端'],actions:['文件上传'],ref:'产品及已授权文件上传接口'},
    {range:[15,17],modes:['本地客户端','本地服务'],actions:['识别应用','本地文件操作'],ref:'本地应用及文件事件归属'},
    {range:[18,36],modes:['桌面客户端','CLI','IDE 扩展','Web'],actions:['文件上传','本地文件操作'],ref:'产品运行形态及业务文件事件'},
    {range:[37,41],modes:['私有实例','企业平台','API'],actions:['已授权接口事件'],ref:'企业实例及授权审计接口'}
  ];
  const capabilities = {
    42:['识别应用','演示应用版本 / 业务账号 / 任务号','产品和形态'],
    43:['输入审计','已提交文本的脱敏摘要','实际提交标识'],
    44:['输出审计','授权输出事件摘要','输出事件编号'],
    45:['文件上传','文件名 / 真实类型','接收端回执编号'],
    46:['文件下载','保存名称 / 任务编号','已保存结果'],
    47:['图片输入','图片文件 / 预设 OCR 摘要','上传回执编号'],
    48:['音视频输入','媒体类型 / 完整指纹编号','上传回执编号'],
    49:['本地文件操作','读、创建、改或删 / 授权目录','目录和任务归属'],
    50:['命令执行','命令类别 / 任务号','事件来源'],
    51:['API调用','目标服务 / 脱敏业务字段','授权接口编号'],
    52:['MCP调用','工具名称 / 脱敏参数 / 任务号','工具调用事件编号'],
    53:['Skill调用','技能名称 / 任务号','技能调用事件编号'],
    54:['外传识别','上传对象及目的端','接收端回执编号'],
    55:['风险判断','规则编号 / 敏感等级','预设检测结果来源'],
    56:['报警及安全审计','事件严重度及处置','统一审计关联号'],
    57:['主动阻断','批准的产品、形态及动作','预设接收状态'],
    58:['扩展适配','候选版本及评估范围','授权接口清单编号']
  };
  function setup(id,title) {
    const index = Number(id.split('.')[1]);
    const group = productGroups.find(({range})=>index >= range[0] && index <= range[1]);
    if (group) return {...group,product:title,scope:group.ref,key:'授权接口编号'};
    const [action,scope,key] = capabilities[index];
    return {product:'企业授权演示应用',modes:['Web','桌面客户端','CLI','API','私有实例'],
      actions:[action],scope,key};
  }
  function simulate(id,config,input) {
    const {source,observation} = input;
    if (!config.authorized || source==='未授权接口') return ['未采集','企业或接口授权未确认'];
    if (source==='接口缺失') return ['不支持','授权接口未提供此动作的事件'];
    if (observation==='接口异常') return ['无法确认','模拟接口异常，未收到有效结果'];
    const action = config.action;
    if (['文件上传','外传识别','图片输入','音视频输入'].includes(action)) {
      if (observation==='仅读取或选中') return ['不构成外传','仅收到本地读取或选择事件'];
      if (observation==='仅尝试') return ['尝试','缺少接收端回执'];
    }
    if (config.action==='主动阻断') {
      if (!config.approved) return ['待确认','该产品、形态及动作未经批准'];
      return observation==='演示违规'
        ? ['模拟阻断','模拟接收端未收到违规样本']
        : ['模拟放行','模拟接收端正常收到样本'];
    }
    if (action==='扩展适配') return ['待评估','候选版本已登记，等待适配评审'];
    if (observation==='仅尝试' || observation==='仅读取或选中') return ['未执行','未取得适用动作的结果事件'];
    if (observation==='执行失败') return ['失败','授权接口报告操作失败'];
    if (observation==='演示违规') return ['报警','收到预设违规标记；业务结果独立记录'];
    return ['已记录','收到授权事件；只存储虚构、最小化业务字段'];
  }
  return {setup,simulate};
})();

function aiScenarioPage() {
  const domain = window.DlpAiScenarios;
  const id = location.hash.split('/')[1];
  const items = req.filter(item=>item.route==='ai');
  const requirement = items.find(item=>item.id===id) || items[0];
  const profile = domain.setup(requirement.id,requirement.title);
  const saved = api.list('aiProfiles').find(item=>item.id===requirement.id);
  const records = api.list('aiRuns').filter(item=>item.requirement===requirement.id);
  const picker = DlpUI.control({key:'aiRequirement',label:'AI 适配指标',value:requirement.id,
    options:items.map(item=>[item.id,item.id+' '+item.title])});
  picker.onchange = ()=>{location.hash='ai/'+picker.value;};
  function edit() {
    const fields = [
      field('mode','评估形态',saved?.mode || profile.modes[0],profile.modes),
      field('action','授权业务动作',saved?.action || profile.actions[0],profile.actions),
      field('version','候选版本',saved?.version || 'DEMO-V1'),
      field('interfaceKey',profile.key,saved?.interfaceKey || 'FIXTURE-I1'),
      field('scope','业务范围或脱敏字段',saved?.scope || profile.scope),
      toggle('authorized','已取得模拟接口授权',saved?.authorized)
    ];
    if (requirement.id==='6.57') fields.push(toggle('approved','已确认产品、形态及动作组合',saved?.approved));
    form('配置 AI 场景 · '+requirement.id,fields,data=>update('aiProfiles',{...data,id:requirement.id}));
  }
  function simulate() {
    if (!saved) return details('请先配置适配场景',[['操作','保存相应产品或能力的评估配置']]);
    form('验证 AI 场景 · '+requirement.id,[
      field('source','事件接口','授权接口',['授权接口','未授权接口','接口缺失']),
      field('observation','预设观察结果','业务成功',['业务成功','演示违规','执行失败','仅尝试','仅读取或选中','接口异常'])
    ],input=>{
      const [outcome,reason] = domain.simulate(requirement.id,saved,input);
      const event = api.event('AI与智能体',profile.product,saved.action,outcome,reason);
      api.save('aiRuns',{requirement:requirement.id,eventId:event.id,outcome,reason,
        profile:profile.product, mode:saved.mode, action:saved.action});
      render();
      return event;
    },'验证适配场景');
  }
  return panel('产品适配与授权事件',
    group(picker,button('配置适配场景',edit,true),button('模拟授权事件',simulate),
      button('核对 AI 接口证据',()=>aiEvidenceFlow(requirement,saved,profile))),
    table(['产品','适配动作','模拟接口授权','范围'],[[profile.product,saved?.action || profile.actions.join(' / '),
      saved?.authorized?'已确认':'待确认',saved?.scope || profile.scope]]),
    requirement.id==='6.58'?table(['基线','候选版本','形态','适用范围','状态'],api.list('aiCandidates').map(r=>[
      r.baseline,r.version,r.mode,r.scope,r.result
    ])):el('span'),
    list(['产品','形态','动作','结果','原因','审计'],records,r=>[
      r.profile,r.mode,r.action,r.outcome,r.reason,link('关联审计','audit/'+r.eventId)
    ]));
}
