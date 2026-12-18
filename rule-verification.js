'use strict';

const dedicatedRuleIds=[1,2,3,4,5,6,7,8,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26];
const patternTemplates={
  '演示手机号':String.raw`^DEMO-MOBILE-[0-9]{2}$`,
  '演示证件号':String.raw`^DEMO-ID-[0-9]{2}$`,
  '演示银行卡号':String.raw`^DEMO-CARD-[0-9]{2}$`,
  '演示邮箱':String.raw`^staff@example\.invalid$`
};
function dedicatedRuleFields(index,item={}) {
  const fields=[field('name','演示规则或模板名称',item.name || 'DEMO-RULE')];
  const specific={
    1:[field('term','配置包含词',item.term||'DEMO'),toggle('fold','忽略英文大小写',item.fold ?? true)],
    2:[field('type','预置规则示例',item.type||'演示邮箱',Object.keys(patternTemplates)),
      {...field('expression','自定义正则表达式（选填）',item.expression),required:false}],
    3:[field('terms','批量合成词条（用逗号分隔）',item.terms||'DEMO-ALPHA,DEMO-BETA')],
    4:[field('relation','合成条件关系',item.relation||'AND',['AND','OR'])],
    5:[field('registered','登记文件样本',item.registered||'登记样本 A',['登记样本 A','登记样本 B'])],
    6:[field('registered','登记文档片段编号',item.registered||'DEMO-TEXT-A'),count('threshold','相似度阈值',item.threshold ?? 80)],
    7:[field('identity','导入的编号',item.identity||'FIXTURE-EMP-1'),field('department','导入的部门',item.department||'演示财务'),
      field('level','导入的虚构级别',item.level||'一级'),
      field('mode','数据库比较范围',item.mode||'编号及部门',['编号及部门','整行匹配'])],
    8:[field('category','自定义业务分类',item.category||'演示内部资料'),
      field('level','敏感级别',item.level||'二级',['一级','二级','三级']),
      field('source','分类依据',item.source||'内容命中',['内容命中','文件属性','来源标签']),
      field('action','该分级的响应',item.action||'报警',['审计','报警','阻断'])],
    11:[field('language','语法模板语言',item.language||'Python',['Python','Java','JS','Shell','SQL']),
      field('token','源码演示标记',item.token||'DEMO-CODE')],
    21:[field('registered','登记音频样本',item.registered||'登记样本 A',['登记样本 A','登记样本 B']),
      field('format','登记音频格式',item.format||'WAV',['WAV','MP3','AAC','FLAC','M4A'])],
    23:[field('registered','登记视频样本',item.registered||'登记样本 A',['登记样本 A','登记样本 B']),
      field('format','登记视频格式',item.format||'MP4',['MP4','AVI','MOV','MKV','WMV'])],
    26:[field('registered','媒体登记编号',item.registered||'DEMO-MEDIA-1'),
      count('threshold','相似度阈值',item.threshold ?? 80),
      field('transformation','获确认的变换样本',item.transformation||'重编码',['剪辑','压缩','重编码'])]
  }[index];
  if (specific) return [...fields,...specific];
  if ([20,24].includes(index)) return [...fields,...mediaFields(item),count('interval','预置采样间隔（秒）',item.interval ?? 5)];
  if ([22,25].includes(index)) return [...fields,...mediaFields(item),count('maxDuration','获准最长片段（秒）',item.maxDuration ?? 30)];
  return [...fields,
    field('language','授权 OCR 语言',item.language||'中英印刷体',['中英印刷体','中文印刷体','英文印刷体']),
    field('term','合成规则标记',item.term||'DEMO-TEXT'),
    field('matcher','预置规则类别',item.matcher || '关键词',['关键词','正则']),
    ...(index===19?[field('printSource','所选打印内容来源',item.printSource||'文本',['文本','图像 OCR'])]:[])];
}
function mediaFields(item) {
  return [field('language','合成媒体语言',item.language||'中文',['中文','英文']),
    field('term','转写或帧标记',item.term||'DEMO-MEDIA')];
}
function observationFields(index,config) {
  const common=[toggle('authorized','合成样本已授权',true),toggle('available','适配器返回了检测结果',true)];
  const map={
    1:[field('variant','预设文本','英文小写',['英文小写','英文大写','无关文本'])],
    2:[field('variant','合成正则结果','已命中',['已命中','未命中'])],
    3:[field('fixture','观察词条','DEMO-BETA')],
    4:['关键词','正则','指纹','文件属性'].map((label,i)=>toggle('match'+i,label+'条件符合',true)),
    5:[field('variant','文件样本关系','改名且字节一致',['原文件','改名且字节一致','同名且内容不同'])],
    6:[field('variant','文档改动样本','部分复制',['未改变','部分复制','大幅修改','无关文档'])],
    7:[field('identity','观察编号',config.identity),field('department','观察部门',config.department),
      field('level','观察级别',config.level)],
    8:[field('source','观察到的分类依据',config.source,['内容命中','文件属性','来源标签']),
      toggle('match','满足自定义分类条件',true)],
    11:[field('language','观察到的语言','Python',['Python','Java','JS','Shell','SQL','普通文本']),
      field('fixture','合成源码标记','DEMO-CODE')],
    21:[field('variant','文件样本关系','改名且字节一致',['原文件','改名且字节一致','同名且内容不同']),
      field('format','观察到的音频格式',config.format,['WAV','MP3','AAC','FLAC','M4A'])],
    23:[field('variant','文件样本关系','改名且字节一致',['原文件','改名且字节一致','同名且内容不同']),
      field('format','观察到的视频格式',config.format,['MP4','AVI','MOV','MKV','WMV'])],
    26:[field('transformation','实际变换夹具','重编码',['剪辑','压缩','重编码','不相关']),
      count('score','适配器合成相似度',85)]
  }[index];
  if (map) return [...common,...map];
  if ([20,22,24,25].includes(index)) return [...common,
    field('language','观察媒体语言',config.language,['中文','英文','未知']),
    count('time','合成匹配位置（秒）',10),count('duration','片段时长（秒）',12),
    ...([22,25].includes(index)?[count('end','转写合成片段终点（秒）',12),field('quality','模拟转写音质','可辨认',['可辨认','噪声过大'])]:[]),
    field('fixture','合成媒体标记','DEMO-MEDIA')];
  const samples={12:'图片文字块',13:'扫描页',14:'红头文件页',15:'票据金额区域',16:'表单字段',17:'传真扫描页',
    18:'已授权截图区域',19:'指定打印页'};
  return [...common,
    field('location','合成观察区域',samples[index]||'页'),
    field('fixture','合成已提取标记','DEMO-TEXT'),
    field('quality','预置质量','清晰印刷体',['清晰印刷体','低清晰度','手写'])];
}
function dedicatedObservation(index,config,input) {
  const checked=(outcome,reason,details={})=>({outcome,reason,details});
  const value=(match,reason,details)=>checked(match?'模拟命中':'未命中',reason,details);
  if (!input.authorized) return checked('未执行','授权范围内没有该合成样本');
  if (!input.available) return checked('无法判定','未获得独立适配器观察，不能记作未命中');
  if (index===1) {
    const fixture={'英文小写':'demo sample','英文大写':'DEMO SAMPLE','无关文本':'UNRELATED'}[input.variant];
    const fold=string=>config.fold?string.replace(/[A-Z]/g,c=>c.toLowerCase()):string;
    return value(fold(fixture).includes(fold(config.term)),'只核对合成标记及英文大小写');
  }
  if (index===2) return value(input.variant==='已命中','预置观察依照已登记表达式；不验证真实身份');
  if (index===3) return value(config.terms.split(/[,，]/).map(word=>word.trim()).includes(input.fixture),'已按独立词条比对');
  if (index===4) {
    const results=Array.from({length:4},(_,i)=>input['match'+i]);
    return value(config.relation==='AND'?results.every(Boolean):results.some(Boolean),
      config.relation+' · '+results.filter(Boolean).length+'/4 条条件');
  }
  if ([5,21,23].includes(index)) {
    const registered=config.registered.endsWith('B')?'B':'A';
    const observed=input.variant==='同名且内容不同'?(registered==='A'?'B':'A'):registered;
    return value(registered===observed&&(!config.format||input.format===config.format),
      '合成完整指纹：登记 '+registered+' / 观察 '+observed,{fileFingerprint:'FIXTURE-SHA-'+observed,fileType:input.format});
  }
  if (index===6) {
    const scores={'未改变':100,'部分复制':85,'大幅修改':45,'无关文档':10};
    const score=scores[input.variant];
    return value(score>=config.threshold,'片段样本 '+input.variant+'；适配器评分 '+score+' / 阈值 '+config.threshold);
  }
  if (index===7) {
    const same=config.identity===input.identity&&config.department===input.department&&
      (config.mode!=='整行匹配'||config.level===input.level);
    return value(same,'仅以明确的合成入库字段组合比较');
  }
  if (index===8) {
    const triggered=config.source===input.source&&input.match;
    return value(triggered,triggered?'分类 '+config.category+' / '+config.level+'；响应 '+config.action:'未满足选定分类来源',
      triggered?{classification:config.category+' / '+config.level,risk:config.action==='阻断'?'高':'中'}:{});
  }
  if (index===11) return value(config.language===input.language&&config.token===input.fixture,'授权模板与语法类别均须一致');
  if (index===26) {
    if (input.score>100) throw Error('合成评分必须在 0 至 100');
    return value(config.transformation===input.transformation&&input.score>=config.threshold,
      '已确认变换：'+config.transformation+'；评分 '+input.score+' / '+config.threshold);
  }
  if ([20,22,24,25].includes(index)) {
    if (input.language!==config.language||input.duration> (config.maxDuration||3600)||input.time>input.duration) {
      return checked('未执行','合成片段超出语言、时间位置或时长约定');
    }
    if ([20,24].includes(index)&&input.time%config.interval!==0) {
      return checked('未执行','该时间位置不在约定的合成采样帧范围');
    }
    if ([22,25].includes(index)&&(input.end<input.time||input.end>input.duration||input.quality==='噪声过大')) {
      return checked('无法判定','音质或转写时间片段无效');
    }
    return value(config.term===input.fixture,'合成命中位置 '+input.time+' 秒，共 '+input.duration+' 秒'+
      ([22,25].includes(index)?'；片段 '+input.time+'–'+input.end+' 秒':''));
  }
  if (input.quality!=='清晰印刷体'&&!(index===19&&config.printSource==='文本')) return checked('无法判定','清晰度或手写超出当前合成适配范围');
  return value(config.term===input.fixture,'合成来源：'+input.location+'；'+config.matcher+(config.printSource?' / '+config.printSource:''),{sourceLocation:input.location});
}
function dedicatedRulePage() {
  const id=location.hash.split('/')[1];
  const index=Number(id?.split('.')[1]);
  if (!id?.startsWith('5.')||!dedicatedRuleIds.includes(index)) return el('span');
  const config=api.list('ruleReviews').find(item=>item.id===id);
  function configure() {
    form('配置专项规则',dedicatedRuleFields(index,config),data=>{
      if (index===2&&data.expression) {
        try { new RegExp(data.expression); } catch { throw Error('表达式语法不合法'); }
      }
      if (data.threshold>100) throw Error('相似度阈值不得高于 100');
      if (([20,24].includes(index)&&!data.interval)||([22,25].includes(index)&&!data.maxDuration)) throw Error('采样参数须大于零');
      if (index===3) data.terms=[...new Set(data.terms.split(/[,，]/).map(s=>s.trim()).filter(Boolean))].join(',');
      update('ruleReviews',{...data,id});
    },'保存专项规则');
  }
  function verify() {
    if(!config) return details('请先配置专项规则',[]);
    form('核对合成样本观察',observationFields(index,config),input=>{
      const result=dedicatedObservation(index,config,input);
      const event=api.event('内容识别',id,'核对证据',result.outcome,result.reason);
      api.save('events',{id:event.id,rule:config.name,...result.details});
      api.save('ruleReviewRuns',{requirement:id,name:config.name,outcome:result.outcome,reason:result.reason,eventId:event.id});
      render();
      return event;
    },'执行规则证据校验');
  }
  const runs=api.list('ruleReviewRuns').filter(row=>row.requirement===id);
  return panel('检测适配器专项核验',
    group(button('配置专项规则',configure),button('核对观察结果',verify)),
    ...(index===3&&config?.terms?[table(['词条','操作'],config.terms.split(',').map(word=>[
      word,button('删除词条',()=>update('ruleReviews',{id,terms:config.terms.split(',').filter(entry=>entry!==word).join(',')}))
    ]))]:[]),
    el('p','本页使用合成夹具和适配器观察，不读取终端文件或执行实际检测。','muted'),
    table(['规则','结论','依据','审计'],runs.map(row=>[row.name,row.outcome,row.reason,link('查看关联审计','audit/'+row.eventId)])));
}
