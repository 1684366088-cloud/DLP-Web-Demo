'use strict';

function formatPage() {
  const domain = window.DlpFormatMock;
  const id = location.hash.split('/')[1];
  const selected = Object.hasOwn(domain.profiles,id) ? id : '4.01';
  const source = req.find(item=>item.id===selected);
  const profile = domain.profiles[selected];
  const controls = api.list('formatControls');
  const saved = controls.find(item=>item.id===selected);
  function configure() {
    const defaults = profile.defaults || {};
    const fields = [
      field('format','内部标记格式',profile.types.split(' ')[0],profile.types.split(' ')),
      {...field('suffix','样本后缀',defaults.suffix),required:false},
      field('condition','样本状态',defaults.condition || '正常',domain.conditions),
      {...count('depth','嵌套层数（外层计 1）',defaults.depth ?? 1),min:1},
      count('size','样本大小（MB）',defaults.size ?? 1),
      count('expanded','累计展开大小（MB）',defaults.expanded ?? 1),
      count('objects','递归对象总数',defaults.objects ?? 1),
      field('remedy','异常处置',saved?.remedy || '审计',domain.remedies)
    ];
    const firstFormats=selected.startsWith('4.') && Number(selected.split('.')[1])<=12;
    if (firstFormats || ['4.15','4.16','4.17','4.18','4.19','4.20','4.21','4.22'].includes(selected)) fields.push(
      field('observedFinding','检测夹具观察','合成命中',['合成命中','合成未命中']),field('ruleName','规则编号','FIXTURE-PARSE'));
    const sections={'4.01':['正文','表格','内嵌 Office','内嵌 ZIP'],'4.03':['幻灯片','内嵌对象','图片 OCR'],'4.12':['信封与正文','附件']};
    if (sections[selected]) fields.push(field('section','合成提取单元',sections[selected][0],sections[selected]));
    if (selected==='4.04') fields.push(field('appVersion','演示产品版本','DEMO-V1'));
    if (['4.05','4.08'].includes(selected)) fields.push({...count('pageNumber','合成页号或帧号',1),min:1});
    if (['4.08','4.09','4.10'].includes(selected)) fields.push(field('identity','指纹样本关系','原样本',['原样本','仅改名','改内容']));
    if (selected==='4.15') fields.push(field('expectedFormat','联合条件的格式','DOCX',profile.types.split(' ')),
      count('minimumSize','联合条件最小体积（MB）',0));
    if (['4.17','4.18'].includes(selected)) fields.push(field('scope','核对范围','子对象',['容器整体','子对象']));
    if (selected==='4.22') fields.push({...count('pageNumber','合成来源页码',2),min:1});
    if (selected==='4.27') fields.push(toggle('moreObjects','达到上限后仍有未处理对象'));
    if (selected==='4.23') {
      const byType=['加密','损坏','未知格式','超限'];
      fields.push(...byType.map((type,i)=>field('remedy'+i,type+'专属处置',saved?.['remedy'+i] || '报警',domain.remedies)));
    }
    if (profile.options) fields.push(field('variant','场景选项',profile.options[0],profile.options));
    if (profile.media) fields.push(
      count('duration','样本时长（秒）',15),count('mediaSize','演示大小上限（MB）',0),
      count('mediaDuration','演示时长上限（秒）',0),count('interval','演示采样间隔（秒）',0)
    );
    form('模拟解析 · '+source.id,fields,input=>{
      if (selected==='4.23') {
        const choice=['加密','损坏','未知格式'].indexOf(input.condition);
        const exceeds=input.depth>3||input.expanded>200||input.size>50||input.objects>200;
        if (choice>=0 || exceeds) input.remedy=input['remedy'+(choice>=0?choice:3)];
      }
      const result = domain.simulate(selected,input);
      api.save('formatControls',{id:selected,remedy:input.remedy,...Object.fromEntries(Object.entries(input).filter(([key])=>/^remedy[0-3]$/.test(key)))});
      const event = api.event('文件解析',selected+' '+input.format,'模拟解析',result.status,
        result.reason+'；处置：'+result.action);
      api.save('events',{id:event.id,fileType:input.format,filePath:result.path,rule:result.rule || '不适用',
        classification:result.detection || '未运行检测',fileFingerprint:result.fingerprint});
      const record = api.save('formatRuns',{requirement:selected,eventId:event.id,input,...result});
      render();
      return {...event, operation:selected+' · '+result.outputs,reason:
        result.reason+'；处置：'+result.action+'；位置：'+result.path+'；检测：'+(result.detection||'未运行检测')+'；记录编号：'+record.id};
    },'执行模拟解析');
  }
  const picker = DlpUI.control({key:'formatRequirement',label:'解析指标',value:selected,
    options:req.filter(x=>Object.hasOwn(domain.profiles,x.id)).map(x=>[x.id,x.id+' '+x.title])});
  picker.onchange = ()=>{location.hash='formats/'+picker.value;};
  const previous = api.list('formatRuns').filter(item=>item.requirement===selected);
  return panel('格式场景与解析边界',
    group(picker,button('配置并运行解析场景',configure,true)),
    table(['指标','候选格式','模拟输出','上次异常处置'],[
      [source.title,profile.types,profile.outputs,saved?.remedy || '审计']
    ]),
    el('p','场景输入为模拟解析器返回的元数据。媒体限值和扩展格式以确认结果为准。','muted'),
    list(['内部格式','后缀','状态','处置','原因','位置','检测','规则','模拟指纹','审计'],previous,item=>[
      item.input.format,item.suffix,item.status,item.action,item.reason,item.path,item.detection || '未运行检测',item.rule || '不适用',item.fingerprint || '不适用',
      link('关联审计','audit/'+item.eventId)
    ]));
}
