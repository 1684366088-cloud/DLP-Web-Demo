'use strict';

const fixtureOutcomes={
  '正常':['通过','已收到','内容正确'],
  '违规':['阻断','未收到','未交付内容'],
  '异常':['失败','未知','解析错误'],
  '边界':['审计','已收到','内容正确']
};
function testWorkspace() {
  const id=location.hash.split('/')[1];
  if (!['9.01','9.02','9.03','9.04','9.09','9.10','9.24','9.25'].includes(id)) return el('span');
  const environments=api.list('qaEnvironments');
  const cases=api.list('qaCases');
  const samples=api.list('qaSamples');
  const runs=api.list('qaRuns');
  const options=items=>items.map(item=>[item.id,item.name]);
  function editEnvironment(item={}) {
    form('登记预配置环境',[
      field('name','环境名称',item.name),field('os','操作系统版本',item.os || 'Windows DEMO'),
      field('app','应用及版本',item.app || 'Mail DEMO-V1'),
      field('product','平台及客户端版本',item.product || 'DEMO-1'),
      field('state','环境状态',item.state || '可执行',['可执行','暂停使用'])
    ],data=>update('qaEnvironments',{...data,id:item.id}));
  }
  function editSample(item={}) {
    form('登记合成测试样本',[
      field('name','样本名称',item.name),field('kind','样本类别',item.kind || '正常',Object.keys(fixtureOutcomes)),
      field('format','样本格式',item.format || 'PDF'),field('fingerprint','合成指纹编号',item.fingerprint || 'FIXTURE-1'),
      field('rule','预期命中规则',item.rule || 'DEMO-RULE'),field('version','样本版本',item.version || 'v1'),
      field('dataset','数据用途',item.dataset || '独立验证',['独立验证','训练使用'])
    ],data=>update('qaSamples',{...data,id:item.id}));
  }
  function editCase(item={}) {
    if (!environments.length || !samples.some(row=>row.dataset==='独立验证')) {
      return details('请先登记预配置环境和独立验证样本',[['环境',link('环境管理','tests/9.01')],['样本',link('样本管理','tests/9.03')]]);
    }
    const usable=samples.filter(row=>row.dataset==='独立验证');
    form('维护并冻结演示用例',[
      field('name','用例名称',item.name),field('requirement','关联需求',item.requirement || id,req.map(x=>[x.id,x.id+' '+x.title])),
      field('environment','指定预配置环境',item.environment || environments[0].id,options(environments)),
      field('sample','独立验证样本',item.sample || usable[0].id,options(usable)),
      field('steps','冻结操作步骤',item.steps || '模拟上传并检查接收端'),
      field('expected','预期业务判定',item.expected || '通过',['通过','阻断','失败','审计']),
      field('mode','执行类别',item.mode || '自动化',['自动化','人工验收'])
    ],data=>{
      const version=(item.version || 0)+1;
      const sample=samples.find(x=>x.id===data.sample);
      const environment=environments.find(x=>x.id===data.environment);
      update('qaCases',{...data,id:item.id,version,sampleSnapshot:sample,environmentSnapshot:environment});
    },'保存并冻结');
  }
  function execute(item,previous) {
    const plan=previous?.plan || item;
    const live=environments.find(env=>env.id===plan.environment);
    const hasLab=live?.state==='可执行';
    form(previous?'复跑冻结版本':'执行已冻结用例',[
      field('execution','执行指令',plan.mode==='人工验收'?'人工录入':'模拟执行',['模拟执行','人工录入','标为未执行','标为不适用']),
      {...field('evidence','人工证据编号'),required:false},
      field('manual','人工观察结果','通过',['通过','阻断','失败','审计'])
    ],input=>{
      const fixture=fixtureOutcomes[plan.sampleSnapshot.kind];
      let observed,receiver,reason,status;
      if (input.execution==='标为不适用') {status='不适用';reason='执行人员标为不适用';}
      else if (!hasLab || input.execution==='标为未执行' || plan.mode==='人工验收'&&input.execution!=='人工录入') {
        status='未执行';reason=!hasLab?'预配置环境暂停或不可用':'未提供此执行方式下的有效执行';
      } else if (input.execution==='人工录入'&&!input.evidence) {status='未执行';reason='人工核验缺少证据';}
      else {
        [observed,receiver,reason]=input.execution==='人工录入'?[input.manual,'人工核验','见人工证据']:fixture;
        status=observed===plan.expected?'通过':'失败';
        if (status==='失败') reason='预期 '+plan.expected+'，观察 '+observed+'；'+reason;
      }
      const event=api.event('模拟测试',plan.requirement,previous?'复跑冻结用例':'执行冻结用例',status,reason,plan.environmentSnapshot.name);
      api.save('qaRuns',{caseId:plan.id,version:plan.version,plan,status,reason,observed,receiver,
        evidence:input.evidence || event.id,eventId:event.id,replayOf:previous?.id,time:event.time});
      render();
      return event;
    },'记录执行结果');
  }
  function exportSummary() {
    const latest=new Map();
    for (const run of runs) {
      const key=run.caseId+'@'+run.version;
      if (!latest.has(key)) latest.set(key,run);
    }
    const reportItems=cases.map(item=>{
      const run=latest.get(item.id+'@'+item.version);
      return run?.version===item.version?run:{caseId:item.id,version:item.version,plan:item,status:'未执行',reason:'当前冻结版本未执行'};
    });
    const counts={通过:0,失败:0,未执行:0,不适用:0};
    reportItems.forEach(item=>counts[item.status]++);
    const executed=counts.通过+counts.失败;
    const automation=reportItems.filter(item=>item.plan.mode==='自动化');
    const automatedExecuted=automation.filter(item=>['通过','失败'].includes(item.status)).length;
    const coverage={automatedExecuted,totalAutomated:automation.length,manual:reportItems.length-automation.length};
    download('冻结用例验证报告.json',{source:'模拟',counts,executed,passRate:executed?counts.通过/executed:null,
      sampleCount:new Set(cases.map(item=>item.sample)).size,caseCount:cases.length,coverage,results:reportItems,runs});
  }
  const controls=group(button('添加测试环境',()=>editEnvironment()),button('添加测试样本',()=>editSample()),
    button('添加冻结用例',()=>editCase()),button('下载冻结用例报告',exportSummary));
  return panel('测试工作台：环境、样本和冻结用例',controls,
    table(['环境','系统','应用','版本','状态','操作'],environments.map(x=>[x.name,x.os,x.app,x.product,x.state,
      button('编辑测试环境',()=>editEnvironment(x))])),
    table(['样本','类别','格式','指纹','规则','版本','用途','操作'],samples.map(x=>[x.name,x.kind,x.format,x.fingerprint,
      x.rule,x.version,x.dataset,button('编辑测试样本',()=>editSample(x))])),
    table(['用例','需求','环境','版本','操作'],cases.map(x=>[x.name,x.requirement,x.environmentSnapshot.name,'v'+x.version,
      group(button('编辑冻结用例',()=>editCase(x)),button('运行冻结用例',()=>execute(x)))])),
    table(['用例','版本','结果','原因','证据','操作'],runs.map(x=>[x.plan.name,'v'+x.version,x.status,x.reason,
      link(x.evidence,'audit/'+x.eventId),button('复跑本版本',()=>execute(null,x))])));
}
