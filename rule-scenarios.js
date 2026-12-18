'use strict';

// Cases use authored observations. They do not read files, run regular expressions,
// perform OCR, or calculate similarity against submitted content.
window.DlpRuleScenarios = (() => {
  const profiles = {
    '5.01':['关键词','包含文本','大小写折叠', 'DEMO'],
    '5.02':['正则表达式','合成样本规则','示例类别','演示邮箱'],
    '5.03':['词典','词条列表','词条匹配','DEMO-ALPHA,DEMO-BETA'],
    '5.04':['组合条件','第二条件','组合关系','大小阈值'],
    '5.05':['完整文件指纹','登记样本指纹编号','比较对象','FIXTURE-SHA-01'],
    '5.06':['相似度指纹','文本片段登记编号','变体类别','FIXTURE-FRAGMENT-01'],
    '5.07':['数据库指纹','授权字段组合','比较范围','虚构编号+部门'],
    '5.08':['分类分级','分类与密级','分类依据','内部资料 / 二级'],
    '5.09':['自然语言分类','标注集及目标类别','标注变体','FIXTURE-TEXT-12 / 内部资料'],
    '5.10':['机器学习分类','独立测试集及目标类别','样本来源','独立集 D-01 / 合同'],
    '5.11':['源代码规则','约定语言及模板','文本类型','Python / 演示模板'],
    '5.12':['图片 OCR','识别语言','授权样本类型','中英文印刷字'],
    '5.13':['扫描版 OCR','识别语言与页号','授权样本类型','中文 / 第 2 页'],
    '5.14':['扫描件 OCR','识别语言及文件标识','授权样本类型','中文 / DEMO-RECORD'],
    '5.15':['票据 OCR','识别语言及票据区域','授权样本类型','中文 / 合成金额区域'],
    '5.16':['表单及表格 OCR','识别语言及表格位置','授权样本类型','中文 / 第 2 行'],
    '5.17':['传真页 OCR','识别语言及页号','授权样本类型','中文 / 第 1 页'],
    '5.18':['授权截图 OCR','截图授权编号','授权样本类型','FIXTURE-SNAPSHOT'],
    '5.19':['打印内容检测','打印任务及数据来源','授权样本类型','FIXTURE-PRINT / 图像'],
    '5.20':['视频画面','采样帧时间位置','媒体样本来源','00:00:12'],
    '5.21':['音频完整指纹','音频格式及登记指纹','比较对象','WAV / FIXTURE-AUDIO-01'],
    '5.22':['音频语音转写','授权录音、语言及片段时间','媒体样本来源','中文 / 00:00:04-00:00:08'],
    '5.23':['视频完整指纹','视频格式及登记指纹','比较对象','MP4 / FIXTURE-VIDEO-01'],
    '5.24':['视频画面 OCR','抽帧间隔及命中时间','媒体样本来源','5 秒 / 00:00:15'],
    '5.25':['视频语音识别','音轨语言及命中时间段','媒体样本来源','中文 / 00:00:04-00:00:08'],
    '5.26':['多媒体相似度','登记样本与变换类型','变体类别','FIXTURE-VIDEO-02 / 重编码'],
    '11.01':['关键词','包含文本','大小写折叠','DEMO'],
    '11.02':['关键词对','关键词对（逗号分隔）','出现顺序','DEMO,PAIR'],
    '11.03':['模糊词','候选词及适用语言','变体类别','DEMO / 英文']
  };
  const options = {
    '大小写折叠':['忽略英文大小写','区分英文大小写'],
    '示例类别':['演示邮箱','演示手机号','演示证件号','演示银行卡号'],
    '组合关系':['AND','OR'],
    '比较对象':['改名且字节相同','同名且字节不同'],
    '比较范围':['字段组合','整行记录'],
    '分类依据':['内容命中','文件属性','来源标签'],
    '标注变体':['同义替换','移除原关键词'],
    '样本来源':['独立测试集','训练样本'],
    '文本类型':['授权源代码','普通文本'],
    '授权样本类型':['授权业务样本','未授权样本'],
    '媒体样本来源':['授权媒体样本','未授权媒体样本'],
    '变体类别':['近似变体','无关样本'],
    '出现顺序':['顺序不限','从左到右']
  };
  const thresholdIds = ['5.06','5.26','11.03'];
  function evaluate(id,input) {
    const [title,label,kind] = profiles[id];
    const {mode,sample,setting} = input;
    function result(status,reason) { return {status,reason,title,label,setting}; }
    if (input.threshold > 100) throw Error('演示阈值不得超过 100');
    if (id==='11.02' && setting.split(/[,，]/).map(s=>s.trim()).filter(Boolean).length !== 2) {
      throw Error('请输入两个以逗号分隔的关键词');
    }
    if (sample === '处理异常') return result('无法判定','模拟上游处理异常，未返回识别证据');
    if (mode.startsWith('未授权')) return result('未执行','未授权样本未进入检测');
    if (id==='5.10' && mode==='训练样本') return result('未执行','训练样本不可作为独立验证结果');
    if (kind==='比较对象' && mode==='同名且字节不同') return result('未命中','演示指纹不一致，文件名称不参与判断');
    if (id==='11.01') {
      const fixture = sample==='候选样本'?'demo':sample==='已知命中样本'?'DEMO':'UNRELATED';
      const foldAscii = value=>value.replace(/[A-Z]/g,char=>char.toLowerCase());
      const normalize = mode==='忽略英文大小写'?foldAscii:value=>value;
      const match=normalize(fixture).includes(normalize(setting));
      return result(match?'模拟命中':'未命中','合成样本标记 '+fixture+'；'+mode);
    }
    if (kind==='大小写折叠' && mode==='区分英文大小写' && sample==='候选样本') {
      return result('未命中','样本词为不同大小写的预设变体');
    }
    if (id==='11.02') {
      if (sample==='无关样本') return result('未命中','合成样本缺少第二个标记');
      const [a,b]=setting.split(/[,，]/).map(value=>value.trim());
      const positions=sample==='候选样本'?{DEMO:[8,12],PAIR:[0,4]}:{DEMO:[0,4],PAIR:[8,12]};
      if (!Object.hasOwn(positions,a)||!Object.hasOwn(positions,b)||a===b) return result('未命中','合成样本中未观察到配置词对');
      const [left,right] = positions[a][0]<positions[b][0]?[a,b]:[b,a];
      const gap = positions[right][0]-positions[left][1];
      if (mode==='从左到右' && left!==a) return result('未命中','合成词对顺序反向');
      return result(gap<=input.span?'模拟命中':'未命中','合成词间隔 '+gap+'；演示上限 '+input.span);
    }
    if (kind==='组合关系' && sample==='候选样本' && mode==='AND') {
      return result('未命中','预设样本只满足一条子条件');
    }
    if (id==='5.11' && mode==='普通文本') return result('未命中','普通文本未通过代码样本分类');
    if (thresholdIds.includes(id)) {
      const score = sample==='无关样本'||mode==='无关样本' ? 20 : 85;
      return result(score>=input.threshold?'模拟命中':'未命中','预设评分 '+score+' / 阈值 '+input.threshold);
    }
    if (sample==='无关样本') return result('未命中','预设样本中无该类检测结果');
    return result('模拟命中',kind==='比较对象'?'改名不改变预设完整指纹':'已收到预设检测结果 · '+mode);
  }
  return {profiles,options,thresholdIds,evaluate};
})();

function ruleScenarioPanel() {
  const domain = window.DlpRuleScenarios;
  const id = location.hash.split('/')[1];
  const selected = Object.hasOwn(domain.profiles,id) ? id : '5.01';
  const [title,label,modeLabel,defaultSetting] = domain.profiles[selected];
  const options = domain.options[modeLabel];
  const prior = api.list('ruleSceneRuns').filter(run=>run.requirement===selected);
  const last = prior[0]?.input;
  const picker = DlpUI.control({key:'ruleRequirement',label:'识别指标',value:selected,
    options:req.filter(x=>Object.hasOwn(domain.profiles,x.id)).map(x=>[x.id,x.id+' '+x.title])});
  picker.onchange = ()=>{location.hash='rules/'+picker.value;};
  function configure() {
    const fields = [
      field('setting',label,last?.setting || defaultSetting),
      field('mode',modeLabel,last?.mode || options?.[0] || defaultSetting,options),
      field('sample','预设样本','候选样本',['候选样本','已知命中样本','无关样本','处理异常'])
    ];
    if (domain.thresholdIds.includes(selected)) fields.push(count('threshold','模拟阈值（0–100）',last?.threshold ?? 80));
    if (selected==='11.02') fields.push(count('span','词间最大跨度（演示字符）',last?.span ?? 4));
    form('模拟规则 · '+selected,fields,input=>{
      const result = domain.evaluate(selected,input);
      const event = api.event('内容识别',selected+' '+title,'演示规则验证',result.status,result.reason);
      api.save('ruleSceneRuns',{requirement:selected,eventId:event.id,input,...result});
      render();
      return event;
    },'执行规则验证');
  }
  return panel('识别指标场景',group(picker,button('配置并验证识别指标',configure,true)),
    el('p','验证的是预设检测结果的接收、阈值及授权分支。没有实际文件、文本或媒体上传。','muted'),
    list(['配置','样本','结果','原因','审计'],prior,run=>[
      run.setting,run.input.sample,run.status,run.reason,link('关联审计','audit/'+run.eventId)
    ]));
}
