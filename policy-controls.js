'use strict';

window.DlpPolicyControls = (() => {
  const supported = [1,2,12,14,15,16];
  const channels = ['邮件','Webmail','USB','浏览器'];
  const watermarkKinds = {14:['DOCX','PDF'],15:['受管应用窗口','受管桌面'],16:['本地打印','网络打印']};
  const defaultConfig = {
    group:'财务组', department:'财务部', user:'演示用户', app:'演示邮件', channel:'邮件', target:'partner.example',
    token:'DEMO', format:'PDF', filename:'报告*.pdf', level:'内部', minimum:1, modifiedSince:'2026-01-01', combine:'全部满足',
    windowMinutes:10, maxCount:3, maxMiB:5, action:'报警',
    text:'内部资料 · DEMO', tone:'蓝色', angle:35, opacity:25, placement:'平铺'
  };
  const bytesPerMiB = 1024 ** 2;
  const mask = (pattern,value) => {
    const parts = pattern.toLowerCase().split('*');
    const text = value.toLowerCase();
    if (parts.length===1) return parts[0]===text;
    if (!text.startsWith(parts[0]) || !text.endsWith(parts.at(-1))) return false;
    let offset = parts[0].length;
    const end = text.length - parts.at(-1).length;
    for (const part of parts.slice(1,-1)) {
      const at = text.indexOf(part,offset);
      if (at<0 || at+part.length>end) return false;
      offset = at+part.length;
    }
    return offset<=end;
  };
  function evaluate(n,config,input,past=[]) {
    if (input.scope==='无权限') return {outcome:'未执行',reason:'当前角色无权执行此模拟场景'};
    if (input.sample==='服务异常') return {outcome:'无法判定',reason:'模拟接口异常，未生成匹配结果或统计记录'};
    if (n===1) {
      const keys = [['group','终端组'],['department','部门'],['user','用户'],['app','应用'],['channel','通道'],['target','目的对象']];
      const differences = keys.filter(([key])=>config[key]!=='全部'&&config[key]!==input[key]).map(([,label])=>label);
      return differences.length?{outcome:'范围外',reason:'不匹配：'+differences.join('、')}:
        {outcome:'匹配策略范围',reason:'终端组、部门、用户、应用、通道与目的对象均符合'};
    }
    if (n===2) {
      const checks = [
        ['授权规则及关键词',input.ruleAuthorized&&config.token===input.token],
        ['真实格式',config.format===input.format],
        ['文件名通配符',mask(config.filename,input.filename)],
        ['文件大小',input.size>=config.minimum],
        ['敏感等级',input.level===config.level],
        ['修改时间',input.modified>=config.modifiedSince]
      ];
      if (!input.ruleAuthorized) return {outcome:'未执行',reason:'未授权规则不得参与处置'};
      const passes = checks.filter(([,yes])=>yes).length;
      const matches = config.combine==='全部满足'?passes===checks.length:passes>0;
      return {outcome:matches?'条件已匹配':'条件未命中',reason:checks.map(([name,yes])=>name+'='+ (yes?'命中':'未命中')).join('；')};
    }
    if (n===12) {
      if (past.some(event=>event.id===input.eventKey)) return {outcome:'重复事件',reason:'同一事件编号仅计一次'};
      if (input.user!==config.user || input.terminal!==config.terminal || input.channel!==config.channel) {
        return {outcome:'范围外',reason:'主体、终端或通道超出策略范围'};
      }
      if (input.delivery!=='已成功') return {outcome:'不计入累计',reason:'仅累计成功的授权外发事件'};
      const when = Date.parse(input.occurredAt);
      if (!Number.isFinite(when)) throw Error('请输入有效的模拟发生时间');
      const start = when-config.windowMinutes*60_000;
      const entry = {id:input.eventKey,when,user:input.user,terminal:input.terminal,channel:input.channel,bytes:Math.round(input.size*bytesPerMiB)};
      const window = [...past,entry].filter(event=>event.when>start&&event.when<=when&&
        event.user===config.user&&event.channel===config.channel&&event.terminal===config.terminal);
      const bytes = window.reduce((sum,event)=>sum+event.bytes,0);
      const hits = (config.maxCount>0&&window.length>=config.maxCount)||(config.maxMiB>0&&bytes>=Math.round(config.maxMiB*bytesPerMiB));
      return {outcome:hits?'累计达到阈值':'累计未达到阈值',entry,count:window.length,bytes,
        reason:'最近 '+config.windowMinutes+' 分钟：'+window.length+' 次 / '+(bytes/bytesPerMiB).toFixed(2)+' MiB；响应：'+(hits?config.action:'审计')};
    }
    if (!config.approved || input.medium!==config.medium) {
      return {outcome:'预览不可用',reason:'当前授权范围、格式、窗口或任务与配置不符'};
    }
    if (input.sample==='普通样本') return {outcome:'正常放行',reason:'正常样本不加水印'};
    return {outcome:'产生水印预览',reason:'演示 '+config.medium+' · '+config.placement,preview:true};
  }
  function settings(n,prior) {
    const config = {...defaultConfig,terminal:terminalIds()[0],medium:watermarkKinds[n]?.[0],...prior};
    if (n===1) return [
      field('group','终端组',config.group,['财务组','研发组','全部']),
      field('department','部门',config.department,['财务部','研发部','全部']),
      field('user','业务用户',config.user),field('app','适用应用',config.app),
      field('channel','传输通道',config.channel,[...channels,'全部']),field('target','目的对象',config.target)
    ];
    if (n===2) return [
      field('token','模拟规则命中标记',config.token),field('format','真实格式条件',config.format,['PDF','DOCX','ZIP']),
      field('filename','文件名模式（支持 *）',config.filename),count('minimum','最小文件大小（MiB）',config.minimum),
      field('level','等级条件',config.level,['公开','内部','机密']),
      {...field('modifiedSince','最早修改日期',config.modifiedSince),type:'date'},
      field('combine','组合方式',config.combine,['全部满足','任一满足'])
    ];
    if (n===12) return [
      field('user','业务用户',config.user),field('terminal','受管终端',config.terminal,terminalIds()),
      field('channel','传输通道',config.channel,channels),count('windowMinutes','统计窗口（分钟）',config.windowMinutes),
      count('maxCount','次数阈值（0 为关闭）',config.maxCount),count('maxMiB','数据量阈值（MiB，0 为关闭）',config.maxMiB),
      field('action','达到阈值后的响应',config.action,['报警','阻断'])
    ];
    return [
      field('text','水印文字',config.text),field('medium','允许的版式或任务',config.medium,watermarkKinds[n]),
      field('tone','水印色调',config.tone,['蓝色','灰色','红色']),
      {...count('angle','旋转角度（°）',config.angle),max:90},
      {...count('opacity','透明度（%）',config.opacity),min:5,max:100},
      field('placement','位置',config.placement,['平铺','居中']),
      toggle('approved','已确认适用条件（演示）',config.approved)
    ];
  }
  function inputs(n,config) {
    if (n===1) return [
      field('group','观察终端组','财务组',['财务组','研发组']),
      field('department','观察部门','财务部',['财务部','研发部']),field('user','观察用户','演示用户'),
      field('app','观察应用','演示邮件'),field('channel','观察通道','邮件',channels),
      field('target','观察目的对象','partner.example')
    ];
    if (n===2) return [
      field('token','观测的规则标记','DEMO'),
      field('format','观察真实格式','PDF',['PDF','DOCX','ZIP']),
      field('filename','观察文件名','报告-演示.pdf'),count('size','观察文件大小（MiB）',2),
      field('level','观察文件等级','内部',['公开','内部','机密']),
      {...field('modified','观察修改日期','2026-12-17'),type:'date'},
      toggle('ruleAuthorized','该规则已获授权',true)
    ];
    if (n===12) return [
      field('eventKey','事件编号',crypto.randomUUID?.() || 'SIM-'+Date.now()),
      {...field('occurredAt','模拟事件发生时间','2026-12-17T09:00'),type:'datetime-local'},
      field('user','观察用户',config.user),field('terminal','观察终端',config.terminal,terminalIds()),
      field('channel','观察通道',config.channel,channels),{...count('size','本次外发大小（MiB）',1),step:'0.01'},
      field('delivery','外发结果','已成功',['已成功','失败','仅尝试'])
    ];
    return [field('medium','实际版式或任务',config.medium,watermarkKinds[n])];
  }
  function validate(n,data) {
    if (n===12 && (!data.windowMinutes || !(data.maxCount || data.maxMiB))) throw Error('窗口及至少一种累计阈值必须大于零');
    if (n===2 && !data.filename.replaceAll('*','').trim()) throw Error('文件名模式至少包含一个明确字符');
  }
  function preview(n,config) {
    const frame=el('section',null,'watermark-frame watermark-'+n);
    frame.setAttribute('aria-label','水印版式预览');
    const caption={14:'文件页预览',15:'应用窗口预览',16:'打印纸面预览'}[n];
    const page=append(el('div',null,'preview-sheet'),el('h3',caption),
      el('p','演示样本｜'+config.medium),el('p','批准范围和预设敏感标记匹配时显示可见水印。'));
    const grid=el('div',null,'watermark-layer '+(config.placement==='居中'?'single':'tiled'));
    grid.style.setProperty('--mark-angle',config.angle+'deg');
    grid.style.setProperty('--mark-opacity',config.opacity/100);
    grid.style.setProperty('--mark-color',({蓝色:'#235686',灰色:'#42516b',红色:'#97263d'})[config.tone]);
    for (let i=0;i<(config.placement==='居中'?1:6);i++) grid.append(el('span',config.text));
    return append(frame,append(page,grid));
  }
  return {supported,evaluate,settings,inputs,validate,preview};
})();
