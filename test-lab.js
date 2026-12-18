'use strict';

window.DlpTestLab = (() => {
  const profiles = [
    ['环境登记','系统版本','应用版本','环境编号'],
    ['用例登记','冻结用例编号','预期结果','操作步骤'],
    ['样本登记','样本格式','演示指纹编号','数据集用途'],
    ['操作执行','预置脚本操作','预期业务结果','环境编号'],
    ['事件字段','预期主体 / 文件 / 通道 / 目标','事件汇总结果','测试场景'],
    ['风险报警','预期规则 / 风险等级 / 对象','报警记录结果','通知渠道'],
    ['阻断证据','目标端证据编号','预计目标端未收到','违规样本'],
    ['放行证据','目标端证据编号','预计目标端收到且正确','正常样本'],
    ['冻结回归','用例及样本版本','预期环境及产品版本','复测批次'],
    ['测试报告','批次及环境','失败原因与证据编号','样本与用例版本'],
    ['兼容组合','系统 × 应用 × 版本 × 动作','预期适配结果','冻结组合编号'],
    ['格式测试','文件格式与解析能力','预期真实类型及内容结果','授权样本编号'],
    ['关键词 / 正则','冻结规则及正反边界','预期样本判定','授权样本编号'],
    ['完整指纹','原样本 / 改名 / 内容变化','预期指纹匹配结果','授权样本编号'],
    ['真实格式','内部类型及原/改后缀','期望格式或未知','授权样本编号'],
    ['OCR 字符准确率','清晰中英文印刷字样本','正确字符 / 标注字符','目标待确认'],
    ['精确率','冻结独立集','真阳性 / (真阳性 + 假阳性)','范围待确认'],
    ['召回率','冻结独立集','真阳性 / (真阳性 + 假阴性)','范围待确认'],
    ['音视频选项','语言与时长','测量口径','转写或帧采样条件'],
    ['审计用例通过率','必填字段及操作结果','正确用例 / 有效执行','冻结批次'],
    ['阻断用例通过率','接收端未收及原因','正确阻断 / 有效违规用例','冻结批次'],
    ['正常用例通过率','接收端结果及内容','正确放行 / 有效正常用例','冻结批次'],
    ['补传对账','断网场景与独立事件ID','完整、遗漏、重复','对账批次'],
    ['自动化覆盖率','可自动化范围及人工场景','已执行 / 自动化总用例','冻结批次'],
    ['样本覆盖','系统、应用及版本组合','预期所需样本类型','冻结清单'],
    ['稳定性','约定时长及缺陷级别','未解决严重缺陷数','严重缺陷口径'],
    ['资源及响应','硬件与负载','CPU、内存、延迟的采集口径','运行环境']
  ];
  const rates = {16:['正确字符数','标注字符数'],17:['真阳性','假阳性'],
    18:['真阳性','假阴性'],20:['符合预期用例数','有效执行用例数'],
    21:['正确阻断用例数','有效违规用例数'],22:['正确放行用例数','有效正常用例数'],
    24:['已执行自动化用例数','约定自动化用例数']};
  const splitIds = value=>value.split(/[,，]/).map(id=>id.trim()).filter(Boolean);
  const matrixCases={
    11:[['win','Windows / 桌面应用 / 指定版本 / 发送'],['mac','macOS / 指定应用版本 / 上传'],['linux','Linux / 指定应用版本 / 复制']],
    12:[['type','真实类型'],['body','正文内容'],['fingerprint','完整指纹'],['container','嵌套或 OCR']],
    13:[['positive','冻结规则正例'],['negative','冻结规则反例'],['boundary','边界样本']],
    14:[['original','原文件命中'],['rename','改名副本命中'],['changed','异内容不命中']],
    15:[['origin','原文件识别'],['suffix','错误后缀仍识别'],['unknown','未知或损坏不冒充识别']]
  };
  const eventFields=[['action','动作'],['actor','主体'],['file','文件'],['channel','通道'],['target','目标'],['result','实际结果']];
  function evaluate(index,config,input) {
    if (input.mode==='未执行' || input.mode==='不适用') return [input.mode,input.note];
    if (index===5) {
      const missing=eventFields.filter(([key])=>!input['observed_'+key]).map(([,label])=>label);
      const mismatch=eventFields.filter(([key])=>input['observed_'+key] && input['observed_'+key]!==config['expected_'+key]).map(([,label])=>label);
      if (!missing.length && !mismatch.length) return ['模拟通过','六项事件字段均与冻结预期相符'];
      return ['模拟失败','缺失：'+(missing.join('、')||'无')+'；不符：'+(mismatch.join('、')||'无')];
    }
    if (index===3 && input.dataset!=='独立测试集') return ['未执行','训练集不能作为独立识别验证数据'];
    if (([7,8,21,22].includes(index) || index===4 && input.mode==='人工核实') && !input.evidence) {
      return ['未执行','缺少目标端或人工核实证据'];
    }
    if (matrixCases[index]) {
      const cases=matrixCases[index].filter(([key])=>config['required_'+key]!==false);
      if (!cases.length) return ['未执行','未配置有效的冻结样本'];
      const failing=cases.filter(([key])=>input['observe_'+key]==='失败').map(([,label])=>label);
      const pending=cases.filter(([key])=>input['observe_'+key]==='未执行').map(([,label])=>label);
      if (failing.length || pending.length) return [failing.length?'模拟失败':'未执行',
        '失败：'+(failing.join('、')||'无')+'；未执行：'+(pending.join('、')||'无')];
      return ['模拟通过','全部 '+cases.length+' 个冻结子用例符合预期'];
    }
    if (index===6) {
      const fields=[['规则',config.alarmRule,input.alarmRule],['等级',config.alarmLevel,input.alarmLevel],
        ['接收对象',config.alarmRecipient,input.alarmRecipient],['通知方式',config.alarmMethod,input.alarmMethod]];
      if (!input.alarmPresent) return ['模拟失败','漏报：只有操作日志或无报警事件'];
      const failures=fields.filter(([,expected,actual])=>expected!==actual).map(([label])=>label);
      return failures.length?['模拟失败','报警不符：'+failures.join('、')]:['模拟通过','报警四字段与冻结预期一致'];
    }
    if (index===7) {
      const passed=input.delivery==='未收到'&&input.controlEvent==='阻断';
      return passed?['模拟通过','控制事件和接收端证据均符合']:
        ['模拟失败','不能确认阻断：控制事件='+input.controlEvent+'；接收端='+input.delivery];
    }
    if (index===8) {
      const passed=input.delivery==='已收到'&&input.integrity==='内容一致';
      return passed?['模拟通过','接收端收到且内容一致']:
        ['模拟失败','正常放行未达标：接收端='+input.delivery+'；核对='+input.integrity];
    }
    if ([20,21,22].includes(index)) {
      const observations=['first','second','third'].map(key=>input['case_'+key]);
      const actual=observations.filter(value=>value!=='未执行');
      if (!actual.length) return ['未执行','有效执行分母为 0'];
      const passed=actual.filter(value=>value==='符合').length;
      return [passed===actual.length?'模拟通过':'模拟失败',
        '正确 '+passed+' / 有效执行 '+actual.length+'；未执行 '+(observations.length-actual.length)];
    }
    if (rates[index]) {
      const total = [17,18].includes(index)?input.numerator+input.denominator:input.denominator;
      if (!total) return ['未执行','有效统计分母为 0'];
      if (input.numerator>total) throw Error('符合项不得超过总数');
      const percent = (100*input.numerator/total).toFixed(2)+'%';
      if ([16,17,18].includes(index)) return ['待评审',percent+'，验收目标待确认'];
      return [input.numerator===total?'模拟通过':'模拟失败',percent+'（'+input.numerator+'/'+total+'）'];
    }
    if (index===23) {
      const expected = new Set(splitIds(config.subject));
      const actual = splitIds(input.observed);
      const seen = new Set(actual);
      const missing = [...expected].filter(id=>!seen.has(id));
      const unexpected = [...seen].filter(id=>!expected.has(id));
      const duplicates = actual.length-seen.size;
      return [missing.length||unexpected.length||duplicates?'模拟失败':'模拟通过',
        '遗漏 '+missing.join('、')+'；非预期 '+unexpected.join('、')+'；重复 '+duplicates+' 条'];
    }
    if (index===25) {
      const recorded = new Set(splitIds(input.observed));
      const missing = ['正常','违规','异常'].filter(label=>!recorded.has(label));
      return [missing.length?'模拟失败':'模拟通过',missing.length?'缺少 '+missing.join('、'):'样本类型齐全'];
    }
    if (index===26) return [input.openDefects===0?'模拟通过':'模拟失败','未解决严重缺陷 '+input.openDefects+' 项'];
    if (index===27) return ['已记录','CPU '+input.cpu+'%，内存 '+input.memory+' MB，响应 '+input.latency+' ms；不设硬性阈值'];
    if (index===19) return ['待评审','单列记录媒体能力测试条件'];
    return input.observed===config.expected?['模拟通过','预期与实际相符']:
      ['模拟失败','预期「'+config.expected+'」，实际「'+input.observed+'」'];
  }
  return {profiles,rates,eventFields,matrixCases,evaluate};
})();

function testLabPage() {
  const domain = window.DlpTestLab;
  const items = req.filter(item=>item.id.startsWith('9.'));
  const id = location.hash.split('/')[1];
  const selected = items.find(item=>item.id===id) || items[0];
  const index = Number(selected.id.split('.')[1]);
  const [title,subject,expected,context] = domain.profiles[index-1];
  const config = api.list('testPlans').find(entry=>entry.id===selected.id);
  const allRuns = api.list('testLabRuns');
  const history = allRuns.filter(entry=>entry.requirement===selected.id);
  const picker = DlpUI.control({key:'testRequirement',label:'测试指标',value:selected.id,
    options:items.map(item=>[item.id,item.id+' '+item.title])});
  picker.onchange = ()=>{location.hash='tests/'+picker.value;};
  function configure() {
    const eventExpected = index===5 ? domain.eventFields.map(([key,label])=>field('expected_'+key,'预期事件'+label,config?.['expected_'+key] || 'DEMO-'+key)) : [];
    if (domain.matrixCases[index]) eventExpected.push(...domain.matrixCases[index].map(([key,label])=>
      toggle('required_'+key,'纳入：'+label,config?.['required_'+key]!==false)));
    if (index===6) eventExpected.push(field('alarmRule','冻结报警规则',config?.alarmRule || 'DEMO-R1'),
      field('alarmLevel','冻结风险等级',config?.alarmLevel || '高',['高','中','低']),
      field('alarmRecipient','冻结报警接收人',config?.alarmRecipient || '演示安全员'),
      field('alarmMethod','冻结通知方式',config?.alarmMethod || '平台告警',['平台告警','邮件通知']));
    form('配置用例 · '+selected.id,[
      field('subject',subject,config?.subject || (index===23?'EV1,EV2':'DEMO-SAMPLE')),
      field('expected',expected,config?.expected || '预期结果'),
      field('context',context,config?.context || 'DEMO-01'),
      field('environment','测试环境','DEMO-WIN-01',terminalIds()),
      field('version','冻结版本',config?.version || 'DEMO-V1'),...eventExpected
    ],data=>update('testPlans',{...data,id:selected.id}));
  }
  function run() {
    if (!config) return details('执行前请保存用例配置',[['用例编号',selected.id]]);
    const fields = [
      field('mode','执行方式','模拟执行',['模拟执行','人工核实','未执行','不适用']),
      field('observed','模拟实际结果',index===23?'EV1,EV2':index===25?'正常,违规,异常':config.expected),
      {...field('evidence','核实证据编号','DEMO-TARGET-01'),required:false},
      field('note','记录说明','模拟环境')
    ];
    if (index===5) fields.push(...domain.eventFields.map(([key,label])=>({...field('observed_'+key,'观察事件'+label,config['expected_'+key]),required:false})));
    if (domain.matrixCases[index]) fields.push(...domain.matrixCases[index].filter(([key])=>config['required_'+key]!==false)
      .map(([key,label])=>field('observe_'+key,'观察：'+label,'通过',['通过','失败','未执行'])));
    if (index===6) fields.push(toggle('alarmPresent','收到报警事件',true),
      field('alarmRule','观察报警规则',config.alarmRule || 'DEMO-R1'),
      field('alarmLevel','观察风险等级',config.alarmLevel || '高',['高','中','低']),
      field('alarmRecipient','观察报警接收人',config.alarmRecipient || '演示安全员'),
      field('alarmMethod','观察通知方式',config.alarmMethod || '平台告警',['平台告警','邮件通知']));
    if ([7,8].includes(index)) fields.push(field('delivery','目标端观察',index===7?'未收到':'已收到',['未收到','已收到','未知']));
    if (index===7) fields.push(field('controlEvent','控制事件','阻断',['阻断','报警','无记录']));
    if (index===8) fields.push(field('integrity','内容核对','内容一致',['内容一致','内容不符','未核对']));
    if (index===3) fields.push(field('dataset','数据集用途','独立测试集',['独立测试集','训练集']));
    if ([20,21,22].includes(index)) {
      const title={20:'审计字段与结果',21:'违规阻断及目标凭据',22:'正常放行及接收内容'}[index];
      for (const [i,key] of ['first','second','third'].entries()) {
        fields.push(field('case_'+key,title+' '+(i+1),'符合',['符合','不符','未执行']));
      }
    }
    if (domain.rates[index] && ![20,21,22].includes(index)) fields.push(count('numerator',domain.rates[index][0],10),count('denominator',domain.rates[index][1],[17,18].includes(index)?1:10));
    if (index===26) fields.push(count('openDefects','未解决严重缺陷数'));
    if (index===27) fields.push(count('cpu','CPU 使用率（%）',20),count('memory','内存（MB）',150),count('latency','响应时间（ms）',30));
    form('执行测试指标 · '+selected.id,fields,input=>{
      const [outcome,reason] = domain.evaluate(index,config,input);
      const event = api.event('模拟测试',selected.id,title,outcome,reason,config.environment);
      api.save('testLabRuns',{requirement:selected.id,eventId:event.id,version:config.version,environment:config.environment,
        expected:config.expected,observed:input.observed,evidence:input.evidence,mode:input.mode,outcome,reason,
        fieldComparison:index===5?Object.fromEntries(domain.eventFields.map(([key,label])=>[label,{expected:config['expected_'+key],actual:input['observed_'+key]}])):null});
      render();
      return event;
    },'执行测试校验');
  }
  function exportReport() {
    const counts = {};
    for (const run of allRuns) counts[run.outcome]=(counts[run.outcome]||0)+1;
    const passed = counts['模拟通过']||0;
    const executed = passed+(counts['模拟失败']||0);
    download('模拟分项测试报告.json',{counts,executed,passRate:executed?passed/executed:null,runs:allRuns});
  }
  return panel('逐项测试与证据',
    group(picker,button('配置测试用例',configure,true),button('运行指标校验',run),
      button('导出分项测试报告',exportReport)),
    list(['版本','环境','预期','实际','结果','原因','日志'],history,r=>[
      r.version,r.environment,r.expected,r.observed,r.outcome,r.reason,link('关联审计','audit/'+r.eventId)
    ]));
}
