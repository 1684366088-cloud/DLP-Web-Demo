'use strict';

const proofPolicyIds=[2,3,6,7,8,10,11,13,17];
const policySubconditions=['关键词','正则','词典','指纹','真实类型','文件名通配符','单文件大小','修改时间','敏感等级'];
function policyProofPage() {
  const id=location.hash.split('/')[1];
  const index=Number(id?.split('.')[1]);
  if (!id?.startsWith('7.')||!proofPolicyIds.includes(index)) return el('span');
  const config=api.list('proofPolicies').find(row=>row.id===id);
  const events=api.list('proofPolicyRuns').filter(row=>row.requirement===id);
  function outcome(status,reason,fields={}) {
    const event=api.event('安全策略',id,'策略专项核验',status,reason);
    const saved=api.save('events',{id:event.id,...fields});
    api.save('proofPolicyRuns',{requirement:id,eventId:event.id,outcome:status,reason});
    render();
    return saved;
  }
  function settings() {
    if (auditDemoRole!=='管理员') return details('操作权限不足',[]);
    const fields=[field('name','专项策略名称',config?.name || 'DEMO-POLICY'),
      toggle('authorized','该专项策略已获演示授权',config?.authorized ?? true)];
    if (index===2) fields.push(field('operator','条件组合','AND',['AND','OR']),
      ...policySubconditions.map((name,i)=>toggle('condition'+i,'启用 '+name,config?.['condition'+i] ?? (i===0))));
    if (index===3) fields.push(count('threshold','单文件大小上限（MiB）',config?.threshold ?? 10));
    if (index===7) fields.push(toggle('toast','已确认终端提示'),toggle('email','已配置模拟邮件通知'));
    if (index===8) fields.push(field('platform','选定系统','DEMO-Windows'),field('app','选定应用','DEMO-APP'),
      field('operation','选定动作','上传'),toggle('verified','已完成演示预操作验证'));
    if (index===13) fields.push(field('label','业务标签','内部'),field('source','标签来源','手动',['手动','数据发现','保存时要求','发送时要求']),
      toggle('copy','复制时继承',true),toggle('saveAs','另存时继承',true),toggle('transmit','外发时继承',true));
    if (index===17) fields.push(field('format','允许加密的格式','PDF',['PDF','DOCX','XLSX']),
      field('principal','许可解密主体','演示授权人'),field('keeper','密钥责任人','演示安全管理员'));
    form('配置策略专项条件',fields,data=>{
      if (index===2&&!policySubconditions.some((_,i)=>data['condition'+i])) throw Error('至少启用一项检测条件');
      update('proofPolicies',{...data,id});
    },'保存策略专项');
  }
  function evaluate() {
    if (!config) return details('请先配置专项条件',[]);
    if ([10,11].includes(index)) return rewrite();
    const fields=[field('sample','合成文件名','demo.pdf'),field('evidence','目标端业务结果','确认收到',['确认收到','确认未收到','未知']),
      toggle('match','合成内容含敏感标记',true)];
    if (index===2) fields.push(...policySubconditions.flatMap((name,i)=>config['condition'+i]?[
      toggle('hit'+i,name+'命中',true),toggle('auth'+i,name+'已获规则授权',true)
    ]:[]));
    if (index===3) fields.push({...count('size','观测文件大小（MiB）',12),step:'0.01'});
    if (index===8) fields.push(field('platform','观察系统',config.platform),field('app','观察应用',config.app),
      field('operation','观察动作',config.operation));
    if (index===13) fields.push(field('action','标签操作','标记',['标记','复制','另存','外发','保存']),toggle('hasLabel','本次已提供标签',true));
    if (index===17) fields.push(field('action','验证操作','加密',['加密','解密']),field('principal','当前文件主体','演示授权人'),
      field('format','观察文件格式','PDF',['PDF','DOCX','XLSX']));
    form('核对策略与业务结果',fields,input=>{
      if (!config.authorized) return outcome('未执行','专项策略或规则未授权');
      const context={object:input.sample,rule:config.name,targetObservation:input.evidence};
      if (index===2) {
        const enabled=policySubconditions.map((name,i)=>({name,i})).filter(({i})=>config['condition'+i]);
        if (enabled.some(({i})=>!input['auth'+i])) return outcome('未执行','存在未授权条件，不参与匹配');
        const hits=enabled.filter(({i})=>input['hit'+i]);
        return outcome((config.operator==='AND'?hits.length===enabled.length:hits.length>0)?'条件命中':'条件未命中',
          config.operator+'；命中 '+hits.map(({name})=>name).join('、'),context);
      }
      if (index===3) return outcome(input.size>config.threshold||input.match?'条件命中':'条件未命中',
        '单文件 '+input.size+' MiB / 上限 '+config.threshold+'；规则 '+(input.match?'命中':'未命中'),context);
      if (index===6) return outcome('仅审计','保留业务原结果，不警报、不阻断', {...context,actual:input.evidence==='确认收到'?'成功':'未知'});
      if (index===7) return input.match?outcome('风险报警','已记录管理端风险'+(config.toast?'、模拟终端提示':'')+
        (config.email?'、演示邮件通知':'')+'；业务结果独立',{...context,risk:'高',actual:input.evidence==='确认收到'?'成功':'未知'}):
        outcome('普通通过','未生成风险报警',context);
      if (index===8) {
        if (!config.verified||['platform','app','operation'].some(key=>config[key]!==input[key])) return outcome('待确认','当前预操作能力或场景组合未验证');
        if (!input.match&&input.evidence==='确认收到') return outcome('正常通过','普通文件成功到达',{...context,actual:'成功'});
        if (input.match&&input.evidence==='确认未收到') return outcome('模拟阻断','独立目标端确认未取得违规对象',{...context,actual:'阻断'});
        return outcome('无法确认','目标结果与期望不符，不记为已阻断或已放行',context);
      }
      if (index===13) {
        const stored=api.list('documentLabels').find(row=>row.id===input.sample);
        if (['保存','外发'].includes(input.action)&&!input.hasLabel&&
            ((config.source==='保存时要求'&&input.action==='保存')||(config.source==='发送时要求'&&input.action==='外发'))) {
          return outcome('必须补标签','指定触发点需要标签后才可继续');
        }
        if (input.action==='标记'||input.action==='保存'&&input.hasLabel) {
          api.save('documentLabels',{id:input.sample,label:config.label,source:config.source,origin:input.sample});
          return outcome('标签已记录',config.source+' / '+config.label);
        }
        const inherit={复制:config.copy,另存:config.saveAs,外发:config.transmit}[input.action];
        if (stored&&inherit) {
          api.save('documentLabels',{id:input.sample+'/'+input.action,label:stored.label,source:stored.source,origin:stored.origin});
          return outcome('标签已保留',input.action+'来源 '+stored.origin+'；标签 '+stored.label);
        }
        return outcome('无继承标签','没有适用的来源标签或继承条件');
      }
      const encrypted=api.list('protectedDocuments').find(row=>row.id===input.sample);
      if (input.action==='解密') {
        if (!encrypted) return outcome('未加密','该演示对象没有加密记录');
        if (input.principal!==encrypted.principal) return outcome('拒绝打开','解密主体不在许可范围');
        return outcome('授权解密','授权模拟查看；密钥责任人 '+encrypted.keeper);
      }
      if (!input.match||input.format!==config.format) return outcome('非适用格式或条件','未标为加密');
      api.save('protectedDocuments',{id:input.sample,format:input.format,principal:config.principal,keeper:config.keeper});
      return outcome('已模拟加密','已记录格式、触发条件及密钥责任人');
    },'执行策略专项校验');
  }
  const permits=api.list('proofPermits').filter(row=>row.requirement===id);
  const splitFiles=text=>[...new Set(text.split(/[,，]/).map(s=>s.trim()).filter(Boolean))];
  function request() {
    if (!config) return details('请先配置专项条件',[]);
    form('申请受控外发许可',[
      field('applicant','演示申请人','DEMO-REQUESTER'),field('files','合成文件清单（逗号分隔）','a.pdf,b.pdf'),
      field('target','许可目标','DEMO-PARTNER'),field('reason','申请理由','售前演示'),
      count('minutes','批准有效期（分钟）',5),count('quota','批准文件发送次数',2)
    ],data=>{
      const files=splitFiles(data.files);
      if (!files.length||!data.minutes||!data.quota) throw Error('清单、有效期及次数必填');
      api.save('proofPermits',{...data,requirement:id,files,policy:config.name,status:'待审批'});
      return outcome('待审批','已记录该范围、文件清单、目标和原因');
    },'提交受控申请');
  }
  function review(requestRow) {
    form('审批受控申请',[
      field('role','模拟审批权限','审批员',['审批员','申请人']),
      field('decision','审批决定','批准',['批准','拒绝']),
      field('note','审批意见','演示批准')
    ],data=>{
      if (data.role!=='审批员') throw Error('无权审批');
      api.save('proofPermits',{id:requestRow.id,status:data.decision,note:data.note,approvedUntil:Date.now()+requestRow.minutes*60_000});
      return outcome(data.decision,'审批意见 '+data.note);
    },'记录受控审批');
  }
  function rewrite() {
    form('尝试使用外发许可',[
      field('user','实际申请人','DEMO-REQUESTER'),field('files','本次文件','a.pdf'),
      field('target','实际目标','DEMO-PARTNER'),field('policy','实际触发策略',config.name)
    ],data=>{
      const files=splitFiles(data.files);
      const permit=permits.find(row=>row.status==='批准'&&row.applicant===data.user&&row.target===data.target&&
        row.policy===data.policy&&files.length>0&&files.every(file=>row.files.includes(file))&&
        row.quota>=files.length&&Date.now()<row.approvedUntil);
      if (!config.authorized||!permit) return outcome('恢复阻断','许可未批、越界、到期或次数用尽',{actual:'阻断'});
      api.save('proofPermits',{id:permit.id,quota:permit.quota-files.length});
      return outcome('临时放行','批准的文件 '+files.join('、')+'；剩余 '+(permit.quota-files.length)+' 次',{actual:'成功'});
    },'核验本次许可');
  }
  return panel('策略业务专项核验',
    group(button('配置策略专项',settings),button('进入专项校验',evaluate),
      ...([10,11].includes(index)?[button('提交外发许可申请',request)]:[])),
    ...([10,11].includes(index)?[table(['申请人','文件','目标','策略','状态','批准剩余次数','意见','操作'],permits.map(row=>[
      row.applicant,row.files.join('、'),row.target,row.policy,row.status,row.quota,row.note,
      row.status==='待审批'?button('审批外发许可',()=>review(row)):'已登记'
    ]))]:[]),
    table(['结果','依据','审计'],events.map(x=>[x.outcome,x.reason,link('查看策略专项审计','audit/'+x.eventId)])));
}
