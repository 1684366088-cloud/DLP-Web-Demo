'use strict';

function deliveryControlsPage() {
  const id=location.hash.split('/')[1];
  if (id==='10.05'||id==='10.06') return panel('统一平台测试交付',
    group(link('环境管理','tests/9.01'),link('冻结用例与样本','tests/9.02'),
      link('执行与验证','tests/9.04'),link('分环境报告','tests/9.10')),
    table(['需求','交付内容','运行入口'],[
      ['10.05','环境、用例、执行、核对、报告均集成于统一平台',link('打开测试工作台','tests/9.01')],
      ['10.06','冻结样本和用例；执行及复跑记录可按环境与版本核对',link('查看测试报告入口','tests/9.10')]
    ]));
  if (!['10.07','10.13','10.15','10.16','10.17'].includes(id)) return el('span');
  const rows=api.list('deliveryControls').filter(item=>item.requirement===id);
  const latest=rows[0];
  const definitions={
    '10.07':[['os','系统及架构','Windows DEMO / x64'],['app','应用及版本','演示邮件 v1'],
      ['mode','运行形态','客户端'],['action','动作与通道','附件发送 / 邮件'],
      ['capability','支持的处置','审计、报警'],['format','格式及解析能力','PDF / 正文解析']],
    '10.13':[['os','冻结系统及架构','Windows DEMO / x64'],['app','冻结应用及版本','演示邮件 v1'],
      ['mode','冻结运行形态','客户端'],['action','冻结动作','附件发送'],
      ['fields','审计字段范围','事件编号、通道和时间'],['capability','允许的处置','审计、报警']],
    '10.15':[['base','验收基准版本','DEMO-V1'],['target','变化后版本','DEMO-V2'],['contract','合同维护引用','DEMO-MAINTAIN']],
    '10.16':[['purpose','授权用途','演示风险审计'],['scope','授权业务范围','企业演示事件'],
      ['fields','允许输出字段','action,risk'],['mask','应脱敏的字段','actor']],
    '10.17':[['indicator','新增或修改指标','DEMO-REQ'],['scope','兼容范围影响','演示应用 V2'],
      ['cases','验收用例引用','DEMO-CASE'],['cost','费用影响','待确认'],['schedule','工期影响','待确认']]
  };
  function register() {
    const fields=definitions[id].map(([key,label,value])=>field(key,label,value));
    if (id==='10.13') fields.push(field('phase','纳入范围','已选一期',['已选一期','条件项','二期','不适用','未选定']));
    if (id==='10.16') fields.push(count('days','留存天数',30),field('role','可访问角色','管理员',['管理员','审计查看员']));
    form('登记专项交付控制',fields,config=>{
      if (id==='10.16') {
        if (!config.days) throw Error('需设置正数留存期限');
        const allowed=['action','risk','actor','eventId'];
        const output=config.fields.split(',').map(value=>value.trim()).filter(Boolean);
        if (!output.length||output.some(key=>!allowed.includes(key))) throw Error('输出字段超出受控演示字段范围');
      }
      update('deliveryControls',{...config,requirement:id,status:'已登记'});
    },'保存专项配置');
  }
  function verify() {
    if (!latest) return details('请先登记专项条件',[]);
    if (id==='10.16') {
      return form('验证模拟数据授权',[
        field('role','申请角色','管理员',['管理员','审计查看员','访客']),
        toggle('managed','受管终端且属于授权业务',true)
      ],input=>{
        if (!input.managed||input.role!==latest.role) return operate(()=>api.event('交付评审',id,'数据范围验证','拒绝','终端、业务或角色未授权'));
        const source={action:'上传',risk:'高',actor:'DEMO-USER',eventId:'DEMO-EVENT-ID'};
        const mask=latest.mask.split(',').map(s=>s.trim());
        const output=Object.fromEntries(latest.fields.split(',').map(s=>s.trim()).filter(Boolean).map(key=>
          [key,mask.includes(key)?'[已脱敏]':source[key]]));
        return operate(()=>api.event('交付评审',id,'数据范围验证','授权输出',JSON.stringify(output)));
      },'验证数据范围');
    }
    if (id==='10.15') {
      return form('核对第三方版本变化',[
        field('installed','观察版本',latest.target),toggle('covered','适配变更已书面纳入维护')
      ],input=>{
        const status=input.installed===latest.base?'基准一致':input.covered?'按约定维护':'范围需评估';
        update('deliveryControls',{id:latest.id,status});
        return api.event('交付评审',id,'版本变化检查',status,latest.base+' → '+input.installed);
      },'核对版本');
    }
    if (id==='10.17') {
      return form('核对变更授权',[
        toggle('customer','模拟甲方书面确认'),toggle('supplier','模拟乙方书面确认')
      ],input=>{
        const status=input.customer&&input.supplier?'已批准模拟变更':'待双方确认';
        update('deliveryControls',{id:latest.id,status});
        return api.event('交付评审',id,'变更审批',status,'费用 '+latest.cost+'；工期 '+latest.schedule);
      },'核对变更审批');
    }
    return form('核对冻结条件',[
      toggle('testPassed','已完成模拟技术验证'),toggle('signed','已记录双方书面示例')
    ],input=>{
      let status='待核对';
      if (['二期','不适用','未选定'].includes(latest.phase)) status='不计入一期';
      else if (latest.phase==='已选一期'&&input.signed||latest.phase==='条件项'&&input.testPassed&&input.signed) status='纳入一期样例';
      update('deliveryControls',{id:latest.id,status});
      return api.event('交付评审',id,'冻结范围检查',status,'技术验证及书面确认条件已核对');
    },'核对冻结条件');
  }
  const fields=definitions[id];
  return panel('交付范围专项控制',group(button('登记专项条件',register),
    id==='10.07'?button('导出兼容性清单',()=>download('演示兼容性清单.json',{source:'模拟',rows})):
      button('执行专项核对',verify)),
    table([...fields.map(([,label])=>label),...(id==='10.13'?['阶段']:[]),'状态'],rows.map(item=>[
      ...fields.map(([key])=>item[key]),...(id==='10.13'?[item.phase]:[]),item.status
    ])));
}
