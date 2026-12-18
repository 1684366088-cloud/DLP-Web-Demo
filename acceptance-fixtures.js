'use strict';

// These settings and results are local, synthetic evidence. They never change formal status.
const acceptanceFamilies={
  '1.01':'Windows','1.02':'macOS','1.03':'国产 Linux',
  '10.02':'Windows','10.03':'macOS','10.04':'国产 Linux'
};
const acceptanceExtraIds=['1.05','5.09','5.10','8.13','9.16','9.17','9.18','9.19','10.10','10.11','10.12','11.02','11.03','11.04'];

function acceptanceFields(id) {
  const t=(key,label,example,options)=>field(key,label,example,options);
  const yes=(key,label)=>toggle(key,label,true);
  const family=acceptanceFamilies[id];
  if (family) {
    const builds={'Windows':['Windows 10 DEMO','Windows 11 DEMO'],
      'macOS':['macOS ARM DEMO','macOS Intel DEMO'],'国产 Linux':['统信 UOS DEMO','银河麒麟 DEMO']}[family];
    return [t('version','候选系统版本',builds[0],builds),t('arch','处理器架构',family==='macOS'?'arm64':'x64',['x64','arm64']),
      t('build','合成包或客户端编号','FIXTURE-CLIENT'),t('signature','模拟签名凭据','FIXTURE-SIGNATURE'),
      ...(family==='国产 Linux'?[t('dependency','依赖清单编号','FIXTURE-DEPS')]:[]),
      yes('authorized','已授权该合成组合')];
  }
  const entries={
    '1.05':[t('host','模拟服务器系统','DEMO-SERVER'),t('database','配置数据库','DEMO-DB'),
      count('port','管理服务端口',8443),t('storage','受控存储目录','/demo/dlp'),t('owner','配置责任角色','演示管理员'),
      yes('network','模拟网络及访问权限已核对'),yes('dependencies','依赖及存储准备完成')],
    '5.09':[t('dataset','独立标注集编号','FIXTURE-LABELS-A'),t('language','评估语种','中文',['中文','英文']),
      t('target','目标语义分类','内部资料'),t('adapter','模拟模型/模板编号','FIXTURE-MODEL-A')],
    '5.10':[t('training','训练集编号','FIXTURE-TRAIN-A'),t('evaluation','独立验证集编号','FIXTURE-TEST-A'),
      t('label','标注类别','内部资料'),t('adapter','模拟模型版本','FIXTURE-MODEL-A')],
    '8.13':[t('type','模拟适配器','AD/LDAP',['AD/LDAP','Syslog']),t('target','授权的模拟服务编号','FIXTURE-TEST'),
      t('protocol','已选协议','LDAPS',['LDAPS','Syslog TLS']),
      t('allowed','要核对的字段白名单','account,department'),yes('authorized','已授权该组模拟字段')],
    '9.16':[t('dataset','OCR 合成独立样本编号','FIXTURE-OCR'),count('expected','参考字符数',100),
      count('target','候选准确率阈值（百分数）',95),yes('quality','清晰中英文印刷体样本')],
    '9.17':[t('dataset','合成独立精确率样本集','FIXTURE-PRECISION'),count('target','候选精确率阈值（百分数）',90)],
    '9.18':[t('dataset','合成独立召回率样本集','FIXTURE-RECALL'),count('target','候选召回率阈值（百分数）',90)],
    '9.19':[t('mode','媒体验证类型','音频转写',['音频转写','视频 OCR']),t('language','拟纳入语种','中文',['中文','英文']),
      count('duration','合成最长片段秒数',30),count('interval','帧采样秒数',5),yes('scope','仅代表已纳入的原型演示范围')],
    '10.10':[t('name','依赖及版本','Playwright / 本地测试工具'),t('license','许可核对引用','DEMO-LICENSE'),
      t('responsible','费用责任演示角色','演示负责人'),t('expiry','证书或账号范围引用','DEMO-VALIDITY')],
    '10.11':[t('revision','原型源码与构建版本','DEMO-COMMIT'),t('build','构建与运行材料引用','README / web'),t('database','初始化脚本或不适用说明','前端原型不适用'),
      t('excluded','禁止移交的内容','未经授权的组件或密钥')],
    '10.12':[t('newWork','新增成果权利记录','待正式约定'),t('existing','既有组件归属记录','待正式约定'),
      t('thirdParty','第三方许可记录','待正式约定'),t('signed','授权文件示例编号','FIXTURE-RIGHTS')],
    '11.02':[t('pair','合成词对（逗号分隔）','基础,PAIR'),t('unit','跨度单位','字符',['字符','UTF-8 字节','词元']),
      t('order','顺序要求','按输入顺序',['按输入顺序','任意顺序']),
      t('boundary','最大值边界','包含最大值',['包含最大值','不包含最大值']),count('span','允许最大跨度',2)],
    '11.03':[t('candidate','合成候选词','演示术语'),t('method','示例适配参数','编辑距离',['编辑距离','相似比分数']),
      t('language','适用语种范围','中文',['中文','英文']),count('threshold','相似度示例阈值（0–100）',80)],
    '11.04':[t('alias','原始名称','DP'),t('mapping','已授权的示例映射','未确认',['未确认','合成演示别名']) ,
      t('reference','模拟映射确认凭据','FIXTURE-DEVICE')]
  };
  return entries[id];
}

function acceptanceObservationFields(id,plan) {
  const common=[field('case','现场观察夹具','正常',['正常','缺失','矛盾'])];
  const extras={
    '5.09':[field('variation','独立语义样本','丢失关键词',['丢失关键词','同义替换','无关语义']),
      field('observedLabel','适配器观察类别',plan.target)],
    '5.10':[count('tp','合成真阳性',9),count('fp','合成误报数',1),count('fn','合成漏报数',2)],
    '8.13':[field('remote','返还结果的模拟服务编号',plan.target)],
    '9.16':[count('correct','合成正确字符数',95)],
    '9.17':[count('tp','合成真阳性',9),count('fp','合成假阳性',1)],
    '9.18':[count('tp','合成真阳性',9),count('fn','合成假阴性',1)],
    '9.19':[field('language','观察语种',plan.language,['中文','英文']),count('duration','观察时长（秒）',15),
      count('interval','观察采样间隔（秒）',plan.interval)],
    '11.02':[field('sequence','合成观察词序','正向',['正向','反向'])],
    '11.03':[field('language','适配器观察语种',plan.language,['中文','英文']),
      field('variant','预设候选变体','近似',['近似','无关'])],
    '11.04':[field('format','观察原始编号','DP',['DOC','DOCX','PPT','PPTX','XLS','XLSX','TXT','PDF','WPS','ET','DP'])]
  };
  if (id==='10.10') common.push(toggle('licenseReviewed','合成许可及有效期凭据核对完成',true));
  if (id==='10.11') common.push(toggle('receivable','合成构建及移交凭据均已核对',true));
  if (id==='10.12') common.push(toggle('agreement','已收到双方演示确认凭据',true));
  return [...common,...(extras[id] || [])];
}

function evaluateAcceptance(id,plan,observation) {
  const response=(status,reason,proof={})=>({status,reason,proof});
  if (observation.case==='缺失') return response('待核验','缺少可独立核对的合成证据');
  if (observation.case==='矛盾') return response('证据冲突','配置条件与独立观察不一致');
  if (acceptanceFamilies[id]) {
    const family=acceptanceFamilies[id];
    const correct=family==='macOS'?(plan.version.includes('ARM')?plan.arch==='arm64':plan.arch==='x64'):plan.arch==='x64';
    if (!correct || !plan.authorized) return response('不适用','架构不匹配或没有演示授权');
    return response('原型验证通过','合成平台、版本、架构、包编号与签名条件齐备；等待正式环境安装验收',
      {family,version:plan.version,architecture:plan.arch,packet:plan.build,signature:plan.signature});
  }
  if (id==='1.05') {
    if (plan.port<1||plan.port>65535||!plan.network||!plan.dependencies) return response('待核验','端口、访问授权或依赖未准备');
    return response('原型验证通过','私有部署前置条件已记录，未发起实际部署',
      {server:plan.host,database:plan.database,port:plan.port,storage:plan.storage,owner:plan.owner});
  }
  if (id==='5.09') {
    if (observation.variation==='无关语义') return response('不匹配','无关语义不判为指定分类');
    if (plan.target!==observation.observedLabel) return response('不匹配','候选类别与标注目标不一致');
    return response('原型验证通过','移除关键词或同义替换后的合成外部分类观察与冻结标签一致',
      {dataset:plan.dataset,model:plan.adapter,label:plan.target,language:plan.language});
  }
  if (id==='5.10') {
    if (plan.training===plan.evaluation) return response('拒绝','训练集与独立验收集不得相同');
    const {tp,fp,fn}=observation;
    if (!tp&&!fp&&!fn) return response('待核验','没有可统计的独立评估观察');
    return response('原型验证通过','按独立合成数据记录误报、漏报和类别；未训练实际模型',
      {model:plan.adapter,training:plan.training,evaluation:plan.evaluation,label:plan.label,tp,fp,fn});
  }
  if (id==='8.13') {
    const contract=plan.type==='AD/LDAP'?{protocol:'LDAPS',fields:['account','department']}:
      {protocol:'Syslog TLS',fields:['eventId','time','outcome']};
    const selected=plan.allowed.split(',').map(item=>item.trim()).filter(Boolean);
    if (!plan.authorized || observation.remote!==plan.target) return response('拒绝','模拟服务或字段未授权');
    if (plan.protocol!==contract.protocol || !selected.length||selected.some(key=>!contract.fields.includes(key))) {
      return response('证据冲突','协议或白名单字段与所选模拟适配器不匹配');
    }
    const fixture={account:'DEMO-UNIQUE',department:'演示部门',eventId:'EVT-1',time:'DEMO-TIMESTAMP',outcome:'演示成功'};
    return response('原型验证通过','仅模拟指定适配器及白名单字段的回执，不连接第三方服务',
      Object.fromEntries(selected.map(key=>[key,fixture[key]])));
  }
  if (['9.16','9.17','9.18'].includes(id)) {
    if (id==='9.16'&&!plan.quality) return response('不适用','低清或手写不进入此口径');
    const numerator=id==='9.16'?observation.correct:observation.tp;
    const denominator=id==='9.16'?plan.expected:observation.tp+(id==='9.17'?observation.fp:observation.fn);
    if (!denominator) return response('待核验','有效分母为零');
    if (numerator>denominator||plan.target>100) return response('证据冲突','原始计数或候选阈值越界');
    const score=100*numerator/denominator;
    return response(score>=plan.target?'原型验证通过':'未达到示例阈值',
      '按独立合成样本计算 '+numerator+'/'+denominator+' = '+score.toFixed(2)+'%，不是实测识别成绩',
      {dataset:plan.dataset,numerator,denominator,score,threshold:plan.target});
  }
  if (id==='9.19') {
    if (!plan.scope||observation.language!==plan.language||observation.duration>plan.duration||
        plan.mode==='视频 OCR'&&observation.interval!==plan.interval) return response('不适用','语种、时长、采样或纳入范围不匹配');
    return response('原型验证通过','媒体类型、样本限制及范围已核对，正式报价和指标未变更',
      {mode:plan.mode,language:plan.language,seconds:observation.duration,interval:observation.interval});
  }
  if (id==='11.02') {
    const pair=plan.pair.split(/[,，]/).map(token=>token.trim());
    if (pair.length!==2||pair[0]!=='基础'||pair[1]!=='PAIR') return response('不匹配','两个标记必须出现在同一合成观察中');
    const gap={字符:2,'UTF-8 字节':6,词元:1}[plan.unit];
    const sameOrder=observation.sequence==='正向'||plan.order==='任意顺序';
    const within=plan.boundary==='包含最大值'?gap<=plan.span:gap<plan.span;
    return response(sameOrder&&within?'原型验证通过':'不匹配','合成间隔 '+gap+' '+plan.unit+'；边界 '+plan.boundary,
      {gap,unit:plan.unit,order:plan.order,boundary:plan.boundary});
  }
  if (id==='11.03') {
    if (observation.language!==plan.language) return response('不适用','不在规则设定语种内');
    if (plan.threshold>100) return response('证据冲突','阈值须在 0 至 100');
    const expectedFixture=observation.language==='中文'?'演示术语':'DEMO';
    const score=observation.variant==='无关'||plan.candidate!==expectedFixture?18:plan.method==='编辑距离'?84:89;
    return response(score>=plan.threshold?'原型验证通过':'不匹配','仅使用所选算法的合成回传评分 '+score,
      {method:plan.method,language:plan.language,score,threshold:plan.threshold});
  }
  if (id==='11.04') {
    if (observation.format!=='DP') return response('原型验证通过','已知格式采用内置对应；继续保留原始编号',
      {format:observation.format});
    if (plan.alias!=='DP'||plan.mapping==='未确认') return response('待核验','DP 未经确认，不能猜测真实格式');
    return response('原型验证通过','合成 DP 别名映射可录入并追溯。真实 DP 含义仍未认定',
      {original:'DP',mapping:plan.mapping,reference:plan.reference});
  }
  if (id==='10.10'&&!observation.licenseReviewed) return response('待核验','合成授权或有效期证据不齐；不判断可移交');
  if (id==='10.11'&&!observation.receivable) return response('待核验','缺少模拟构建、交付范围或依赖清单');
  if (id==='10.12'&&!observation.agreement) return response('待核验','缺少双方对合成权利边界的核验证据');
  return response('原型验证通过','已登记该交付项的独立资料及范围；正式权利、费用、签字和移交状态保持原记录',plan);
}
function acceptanceFixturePage() {
  const id=location.hash.split('/')[1];
  if (!acceptanceFamilies[id]&&!acceptanceExtraIds.includes(id)) return null;
  const plan=api.list('acceptanceFixtures').find(item=>item.id===id);
  const runs=api.list('acceptanceFixtureRuns').filter(run=>run.requirement===id);
  function configure() {
    const fields=acceptanceFields(id).map(field=>({...field,value:plan?.[field.key] ?? field.value}));
    form('配置独立原型验收条件',fields,data=>update('acceptanceFixtures',{id,...data}),'保存原型条件');
  }
  function run() {
    if (!plan) return details('请先登记原型条件',[]);
    form('提交独立合成观察',acceptanceObservationFields(id,plan),input=>{
      const {status,reason,proof}=evaluateAcceptance(id,plan,input);
      const event=api.event('原型验收',id,'核验独立合成观察',status,reason);
      api.save('acceptanceFixtureRuns',{requirement:id,status,reason,proof,eventId:event.id,time:event.time});
      render();
      return event;
    },'核对原型证据');
  }
  return panel('独立原型验收条件',group(button('配置原型验收',configure),button('运行原型验收',run)),
    el('p','使用独立合成证据；正式环境、签名、准确率和甲方确认另行留存。','muted'),
    table(['时间','原型结果','理由','结构化证据','审计'],runs.map(row=>[
      row.time,row.status,row.reason,JSON.stringify(row.proof),link('打开原型验收日志','audit/'+row.eventId)
    ])));
}
