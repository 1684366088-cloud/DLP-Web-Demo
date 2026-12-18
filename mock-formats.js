'use strict';

// Fixture metadata represents parser output received from a future adapter.
window.DlpFormatMock = (() => {
  const profiles = {
    '4.01': {types:'DOC DOCX', outputs:'正文；表格文字；内嵌 Office/ZIP 路径', location:'演示.docx/内嵌.zip/样本.txt'},
    '4.02': {types:'XLS XLSX CSV', outputs:'工作表；单元格；整表汇总', location:'演示.xlsx#Sheet1!A1', options:['整表汇总','逐工作表（待确认）']},
    '4.03': {types:'PPT PPTX', outputs:'幻灯片文字；内嵌对象；图片 OCR', location:'演示.pptx#幻灯片 2'},
    '4.04': {types:'WPS ET DPS', outputs:'正文；单元格；演示文字', location:'演示.et#Sheet1!A1', options:['原生格式','兼容格式（待确认）']},
    '4.05': {types:'PDF', outputs:'文本提取；逐页 OCR；加密状态', location:'演示.pdf#第 2 页', options:['文本型 PDF','扫描型 PDF']},
    '4.06': {types:'TXT RTF HTML XML JSON', outputs:'按候选编码提取文本', location:'演示.txt#第 1 行', options:['UTF-8','GB18030','GBK','UTF-16']},
    '4.07': {types:'ZIP RAR 7Z TAR GZ', outputs:'子文件路径及内容', location:'演示.zip/样本.txt', extended:['RAR','7Z','TAR','GZ']},
    '4.08': {types:'JPG JPEG PNG BMP GIF TIFF', outputs:'真实格式；完整指纹；模拟 OCR', location:'演示.png#第 1 帧'},
    '4.09': {types:'MP3 WAV AAC FLAC M4A', outputs:'真实格式；大小；完整指纹', location:'演示.wav'},
    '4.10': {types:'MP4 AVI MOV MKV WMV', outputs:'真实格式；完整指纹', location:'演示.mp4'},
    '4.11': {types:'PY JAVA C CPP JS SH SQL', outputs:'源码文本及语言特征', location:'demo.py#第 8 行'},
    '4.12': {types:'EML MSG', outputs:'主题；收发字段；正文；附件路径', location:'演示.eml/附件.txt'},
    '4.13': {types:'DOCX XLSX PPTX PDF ZIP', outputs:'加密状态；未解析原因', location:'加密样本', defaults:{condition:'加密'}},
    '4.14': {types:'DOCX PDF ZIP TXT', outputs:'区分损坏、截断、未知格式及编码失败', location:'异常样本', defaults:{condition:'损坏'}},
    '4.15': {types:'DOCX PDF ZIP', outputs:'内部标记判定的真实格式；扩展名不一致标记', location:'错后缀样本', defaults:{suffix:'TXT'}},
    '4.16': {types:'DOCX XLSX PPTX', outputs:'正文、单元格或幻灯片；文件整体结果', location:'演示 Office 文档'},
    '4.17': {types:'ZIP', outputs:'容器及子文件命中；路径与层级', location:'演示.zip/样本.txt'},
    '4.18': {types:'ZIP', outputs:'ZIP 递归和最内层文件定位', location:'演示.zip/内层.zip/样本.txt', defaults:{depth:2}},
    '4.19': {types:'DOCX XLSX PPTX', outputs:'嵌入 Office 对象及路径', location:'演示.docx/对象.xlsx', defaults:{depth:2}},
    '4.20': {types:'DOCX XLSX PPTX', outputs:'内嵌 ZIP 的子文件路径', location:'演示.docx/对象.zip/样本.txt', defaults:{depth:2}},
    '4.21': {types:'ZIP DOCX', outputs:'混合嵌套的末端容器与命中路径', location:'混合容器',
      options:['ZIP → Office → ZIP','Office → ZIP → Office'], defaults:{depth:3}},
    '4.22': {types:'DOCX XLSX PPTX PDF', outputs:'图片提取；OCR 结果；所属文件或页码', location:'演示文件#第 2 页/图片 1'},
    '4.23': {types:'DOCX PDF ZIP TXT', outputs:'未解析范围；各异常的处置', location:'异常样本', defaults:{condition:'未知格式'}},
    '4.24': {types:'ZIP DOCX', outputs:'容器层数，外层计 1', location:'嵌套边界样本', defaults:{depth:3}},
    '4.25': {types:'DOCX TXT PDF', outputs:'普通文件大小边界', location:'文件大小边界样本', defaults:{size:50}},
    '4.26': {types:'ZIP', outputs:'累计展开大小边界', location:'解包大小边界样本', defaults:{expanded:200}},
    '4.27': {types:'ZIP DOCX', outputs:'递归累计对象数边界', location:'对象数边界样本', defaults:{objects:200}},
    '4.28': {types:'MP3 WAV MP4 MOV', outputs:'按格式配置大小、时长与采样条件', location:'媒体限值边界样本', media:true},
    '11.04': {types:'DOC DOCX PPT PPTX XLS XLSX TXT PDF WPS ET DP', outputs:'指定格式识别结果', location:'2.6 演示样本', extended:['DP']}
  };
  const conditions = ['正常','加密','损坏','截断','未知格式','编码不支持'];
  const remedies = ['审计','报警','阻断','放行'];
  const mediaFormats = ['MP3','WAV','AAC','FLAC','M4A','MP4','AVI','MOV','MKV','WMV'];

  function fixtureInspection(identifier,input,profile) {
    const completed=input.observedFinding || '未运行检测';
    const result={detection:completed,rule:completed==='合成命中'?(input.ruleName || 'FIXTURE-PARSE'):'不适用',
      location:profile.location};
    const n=Number(identifier.split('.')[1]);
    const basename='DEMO.'+input.format.toLowerCase();
    const layouts={
      1:{'正文':'正文段落 1','表格':'表格 R1C2','内嵌 Office':'嵌入对象.xlsx','内嵌 ZIP':'内嵌.zip/样本.txt'},
      2:{'整表汇总':input.format==='CSV'?'CSV 表头与记录':'所有工作表与单元格','逐工作表（待确认）':'Sheet1!A1'},
      3:{'幻灯片':'幻灯片 2 正文','内嵌对象':'幻灯片 2/对象','图片 OCR':'幻灯片 2/图片 1'},
      4:{'WPS':'正文','ET':'单元格 B2','DPS':'幻灯片 2'},
      5:{'文本型 PDF':'第 '+(input.pageNumber||1)+' 页 / 文本','扫描型 PDF':'第 '+(input.pageNumber||1)+' 页 / 预置 OCR'},
      6:{'TXT':'纯文本','RTF':'富文本正文','HTML':'页面可见正文','XML':'XML 文本节点','JSON':'JSON 字段文本'},
      7:{'ZIP':'容器/演示子文件.txt'},
      8:{'图片':'第 '+(input.pageNumber||1)+' 帧 / OCR 观察'},
      9:{'媒体':'音频文件 / 不含转写'},10:{'媒体':'视频文件 / 不含画面或音轨解析'},
      11:{PY:'Python',JAVA:'Java',C:'C',CPP:'C++',JS:'JavaScript',SH:'Shell',SQL:'SQL'},
      12:{'信封与正文':'主题 / 收发字段 / 正文','附件':'附件/演示资料.pdf'}
    };
    if (identifier.startsWith('4.')&&n<=12) {
      const key=({1:input.section||'正文',2:input.variant,3:input.section||'幻灯片',4:input.format,5:input.variant,
        6:input.format,7:input.format,8:'图片',9:'媒体',10:'媒体',11:input.format,12:input.section||'信封与正文'})[n];
      result.location=basename+' / '+(layouts[n][key]||profile.location);
      if (n===4) result.location+=' · '+input.variant+' · '+(input.appVersion||'DEMO-V1');
      if (n===6) result.location+=' · '+input.variant;
      if ([8,9,10].includes(n)) result.fingerprint='FIXTURE-FP-'+(input.identity==='改内容'?'B':'A');
    }
    if (identifier==='4.16') {
      const location={DOCX:'演示.docx/正文及表格',XLSX:'演示.xlsx/工作簿单元格',PPTX:'演示.pptx/幻灯片 2'};
      result.location=location[input.format];
    }
    if (identifier==='4.17'||identifier==='4.18') {
      const path=Array.from({length:input.depth},(_,i)=>'容器'+(i+1)+'.zip').join('/');
      result.location=path+(input.scope==='容器整体'?'':'/样本.txt');
    }
    if (identifier==='4.19'||identifier==='4.20') {
      result.location='演示.'+input.format.toLowerCase()+
        (identifier==='4.19'?'/嵌入对象.xlsx':'/嵌入对象.zip/样本.txt');
    }
    if (identifier==='4.21') result.location=input.variant+' / 子对象';
    if (identifier==='4.22') result.location='演示.'+input.format.toLowerCase()+'#第 '+(input.pageNumber || 2)+' 页/图片 1';
    if (identifier==='4.15'&&input.expectedFormat) {
      result.detection=input.format===input.expectedFormat&&input.size>=(input.minimumSize || 0)&&completed==='合成命中'?
        '联合条件命中':'联合条件未命中';
      result.rule=result.detection==='联合条件命中'?(input.ruleName || 'FIXTURE-PARSE'):'不适用';
    }
    return result;
  }
  function simulate(identifier,input) {
    const profile = profiles[identifier];
    if (!profile?.types.split(' ').includes(input.format) || !conditions.includes(input.condition)) {
      throw Error('格式或样本状态不在本指标范围');
    }
    const isMedia = mediaFormats.includes(input.format);
    const suffix = input.suffix.trim().replace(/^\./,'').toUpperCase() || input.format;
    const mismatch = suffix !== input.format;
    const errors = [
      [input.condition !== '正常',input.condition],
      [input.depth > 3,'超过 3 层嵌套'],
      [!isMedia && input.size > 50,'普通文件超过 50 MB'],
      [input.expanded > 200,'累计展开超过 200 MB'],
      [input.objects > 200,'累计对象超过 200 个'],
      [input.objects===200 && input.moreObjects,'已处理 200 个对象；尚有未解析对象'],
      [profile.media && input.mediaSize && input.size > input.mediaSize,'超过媒体演示大小限制'],
      [profile.media && input.mediaDuration && input.duration > input.mediaDuration,'超过媒体演示时长限制']
    ];
    if (profile.extended?.includes(input.format)) {
      return {status:'待确认',action:'未执行',reason:'该格式待确认',suffix,mismatch,path:'未采集', outputs:'未解析'};
    }
    if (profile.media && !(input.mediaSize && input.mediaDuration && input.interval)) {
      return {status:'待确认',action:'未执行',reason:'请配置大小、时长及采样演示限值',suffix,mismatch,path:'未采集',outputs:'未解析'};
    }
    const error = errors.find(([failed])=>failed)?.[1];
    if (error) return {status:'未完整解析',action:input.remedy,reason:error,suffix,mismatch,path:profile.location,outputs:'未解析',detection:'未运行检测',rule:'不适用'};
    const boundary = profile.media && (input.size === input.mediaSize || input.duration === input.mediaDuration);
    const inspection=fixtureInspection(identifier,input,profile);
    return {status:boundary?'达到演示上限':'模拟解析完成',action:boundary?input.remedy:'记录结果',
      reason:boundary?'达到媒体演示限值':mismatch?'内部格式与后缀不一致':'样本在预设范围内',
      suffix,mismatch,path:inspection.location,outputs:profile.outputs,detection:inspection.detection,rule:inspection.rule,fingerprint:inspection.fingerprint};
  }
  return {profiles,conditions,remedies,simulate};
})();
