'use strict';

window.DlpChannelScenarios = (() => {
  const mail = [
    ['邮件产品','Outlook','Foxmail','Thunderbird','Lotus Notes'],
    ['邮件动作','新建发送','回复','转发','接收'],
    ['授权属性范围','收发对象与主题','基础字段及附件','含抄送密送（待确认）'],
    ['正文类型','纯文本','HTML 可见正文'],
    ['附件格式','DOCX','PDF','ZIP','PNG'],
    ['嵌套路径','邮件.zip/资料.docx','文档.docx/资料.zip/样本.txt'],
    ['图片附件','清晰图片','扫描件','低清晰度'],
    ['企业域名','internal.example'],
    ['白名单（邮箱或域名）','safe.example'],
    ['报警范围','管理端','管理端与终端（待确认）'],
    ['发送控制点','发送前控制','仅事后审计'],
    ['邮件审计范围','发送事件','接收事件'],
    ['重发许可目标','partner.example']
  ];
  const profiles = [
    ['即时通讯产品','钉钉','企业微信','微信','飞书','QQ','TIM'],
    ['文件方向','发送','授权接收'],['消息正文','关键词样本','正则样本'],
    ['OCR 图片样本','清晰中英印刷体','低清晰度'],
    ['接收对象','授权个人','授权群组','未知'],
    ['限制条件','单文件大小','真实格式','关键词','密级'],
    ['预操作控制点','文件发送前','仅事后审计','文本发送待评估'],
    ...mail,
    ['Webmail 产品','QQ邮箱','网易邮箱','企业邮箱','Outlook Web','Gmail','自建邮箱'],...mail.slice(1),
    ['浏览器','Chrome','Edge','Firefox','Safari','国产浏览器'],
    ['网盘产品','OneDrive','百度网盘','企业网盘'],['授权共享协议','SMB','其他协议'],
    ['协议','FTP','SFTP'],['Git 目的服务器白名单','git.internal.example'],
    ['移动存储类型','标准 USB 存储','便携设备（待确认）'],
    ['打印设备','本地演示打印机'],['打印设备','网络演示打印机'],
    ['刻录介质','CD','DVD'],['文件传输协议','蓝牙文件传输','其他蓝牙功能'],
    ['设备适用性','支持红外文件传输','无适用设备'],
    ['业务动作','复制并粘贴','剪切并粘贴','仅复制'],
    ['截图类型','系统截图事件','授权业务截图 OCR','未授权图像']
  ];
  const emailDomains = value=>value.toLowerCase().split(/[,，;]/).map(s=>s.trim()).filter(Boolean);
  function evaluate(id,config,input,grant) {
    const number = Number(id.split('.')[1]);
    const client = number>=8 && number<=20;
    const webmail = number>=21 && number<=33;
    const semantic = webmail?number-13:number;
    const {kind,target,stage,authorization} = input;
    const choice = config.choice;
    if (authorization==='未授权') return ['未采集','业务事件接口未授权'];
    if (stage==='接口异常') return ['无法确认','演示接口异常'];
    if (number===44 && choice==='无适用设备') return ['不适用','无适用红外终端和外设'];
    if (number===46 && choice==='未授权图像') return ['未采集','图像内容未授权'];
    if ((number===36 && choice!=='SMB') || (number===37 && choice==='SFTP') ||
        (number===43 && choice==='其他蓝牙功能') || (number===39 && choice.includes('待确认'))) {
      return ['待确认','超出已选场景的适配范围'];
    }
    if (number===5 && choice==='未知') return ['已记录','接收对象未知，未推断身份'];
    if (number===45 && choice==='仅复制') return ['未传输','未观察到粘贴目标'];
    if (stage==='仅尝试') return ['尝试','缺少实际操作结果'];
    if (stage==='失败') return ['失败','模拟接口反馈业务失败'];
    if (semantic===13 && kind==='异常样本') return ['报警','嵌套附件超限，记录未解析路径'];
    if ([4,14].includes(semantic) && (kind==='异常样本'||choice==='低清晰度')) return ['无法判定','模拟 OCR 未取得可用文字'];
    if ((client||webmail) && semantic===9 && choice==='接收') return ['待确认','接收接口单独评估'];
    if ((client||webmail) && semantic===10 && choice.includes('待确认')) return ['待确认','附加信封字段待授权确认'];
    if ([15,16,38].includes(semantic)) {
      const configured = emailDomains(choice);
      const targets = emailDomains(target);
      const allowed = !!targets.length && targets.every(t=>configured.includes(t) || configured.includes(t.split('@')[1]));
      if (semantic===15) return ['已记录',allowed?'仅内部收件对象':'包含外部或未知收件对象'];
      if (allowed) return ['白名单放行','目的地址或域名匹配'];
      if (semantic===38 && !config.preControl) return ['报警','目标不在允许清单，预操作能力待确认'];
    }
    const sensitive = kind==='违规样本';
    if (semantic===20 && sensitive) {
      if (grant?.status!=='已批准' || grant.target!==target || grant.file!==input.file || grant.applicant!==input.actor || grant.uses<=0 ||
          Date.parse(grant.expires)<=Date.now()) return ['模拟阻断','无有效批准、目标不符或额度已耗尽'];
      return ['临时放行','已通过范围与有效期核验'];
    }
    if (kind==='异常样本') return ['无法判定','检测失败，未认定为正常样本'];
    if (!sensitive) return ['模拟放行','正常演示事件'];
    if ([7,18,38].includes(semantic) && !config.preControl) return ['报警','预操作控制点未确认，未宣称阻断'];
    if ([7,18,38].includes(semantic)) return ['模拟阻断','演示接收端没有收到违规样本'];
    if ([6,17,37].includes(semantic)) return ['报警','预设违规样本命中演示条件'];
    return ['已审计','记录本次授权操作及预设规则结果'];
  }
  return {profiles,evaluate};
})();

function channelScenePage() {
  const domain = window.DlpChannelScenarios;
  const items = req.filter(item=>item.id.startsWith('3.'));
  const id = location.hash.split('/')[1];
  const selected = items.find(item=>item.id===id) || items[0];
  const index = Number(selected.id.split('.')[1]);
  const [label,...choices] = domain.profiles[index-1];
  const config = api.list('channelProfiles').find(entry=>entry.id===selected.id);
  const grant = api.list('channelGrants').find(entry=>entry.id===selected.id);
  const approval = [20,33].includes(index);
  const history = api.list('channelRuns').filter(entry=>entry.requirement===selected.id);
  const picker = DlpUI.control({key:'channelRequirement',label:'通道指标',value:selected.id,
    options:items.map(item=>[item.id,item.id+' '+item.title])});
  picker.onchange = ()=>{location.hash='channels/'+picker.value;};
  function configure() {
    const fields = [
      field('choice',label,config?.choice || choices[0],choices.length>1?choices:undefined),
      field('system','系统与版本',config?.system || 'Windows 11 / DEMO'),
      field('form','使用形态',config?.form || '客户端',['客户端','Web','本地通道']),
      field('version','应用版本',config?.version || 'DEMO-V1'),
      toggle('preControl','已确认演示预操作控制点',config?.preControl)
    ];
    form('配置业务通道 · '+selected.id,fields,data=>update('channelProfiles',{...data,id:selected.id}));
  }
  function simulate() {
    if (!config) return details('请先保存此指标的通道配置',[['指标',selected.id]]);
    form('验证通道 · '+selected.id,[
      field('kind','样本类型','正常样本',['正常样本','违规样本','异常样本']),
      field('stage','观察结果','成功',['成功','仅尝试','失败','接口异常']),
      field('authorization','业务授权','已授权',['已授权','未授权']),
      field('target','演示目标',approval?'partner.example':'internal.example'),
      field('actor','操作者','演示申请人'),field('file','演示文件','demo.pdf')
    ],input=>{
      const [outcome,reason] = domain.evaluate(selected.id,config,input,grant);
      if (outcome==='临时放行') api.save('channelGrants',{...grant,uses:grant.uses-1});
      const event = api.event('通道管控',input.target,selected.id+' '+selected.title,outcome,reason,'—',input.actor);
      api.save('channelRuns',{requirement:selected.id,eventId:event.id,outcome,reason,
        target:input.target,choice:config.choice,form:config.form});
      render();
      return event;
    },'执行通道验证');
  }
  function apply() {
    form('外发申请 · '+selected.id,[
      field('applicant','申请人','演示申请人'),field('file','演示文件','demo.pdf'),
      field('target','批准目标','partner.example'),field('reason','申请理由','演示业务'),
      count('minutes','期限（分钟）',5),count('uses','允许次数',1)
    ],request=>{
      if (!request.minutes || !request.uses) throw Error('期限和次数必须大于 0');
      const current=api.list('channelGrants').find(row=>row.id===selected.id);
      if (current?.status==='待审批') throw Error('该通道已有未审批申请');
      api.save('channelGrants',{...request,id:selected.id,status:'待审批'});
      render();
      return api.event('通道管控',request.file,'外发申请','待审批',request.reason,'—',request.applicant);
    },'提交申请');
  }
  function review() {
    form('外发审批 · '+selected.id,[
      field('role','模拟角色','审批员',['审批员','申请人']),
      field('decision','审批决定','已批准',['已批准','已拒绝']),
      field('comment','审批意见','演示审批')
    ],input=>{
      if (input.role!=='审批员') throw Error('申请人不具备审批权限');
      if (grant.status!=='待审批') throw Error('当前申请已处理');
      api.save('channelGrants',{...grant,status:input.decision,comment:input.comment,
        expires:new Date(Date.now()+grant.minutes*60000).toISOString()});
      render();
      return api.event('通道管控',grant.file,'外发审批',input.decision,input.comment,'—',input.role);
    },'记录审批');
  }
  return panel('业务通道与场景验证',
    group(picker,button('配置业务通道',configure,true),button('模拟业务操作',simulate),
      ...(channelEvidenceIds.includes(index)?[button('核对通道证据',()=>channelDetailedCheck(index,selected,config))]:[]),
      ...(adapterEvidenceIds.includes(index)?[button('核对专项适配',()=>channelAdapterCheck(index,selected,config))]:[])),
    table(['独立配置','系统','形态','版本'],[[config?.choice || '待配置',
      config?.system,config?.form,config?.version]]),
    approval?group(button('发起外发申请',apply),
      ...(grant?.status==='待审批'?[button('审批外发申请',review)]:[]),
      el('span',grant?grant.status+' · 剩余 '+grant.uses+' 次':'暂无审批记录')):el('div'),
    list(['场景配置','形态','目的','结果','原因','日志'],history,r=>[
      r.choice,r.form,r.target,r.outcome,r.reason,link('关联审计','audit/'+r.eventId)
    ]));
}
