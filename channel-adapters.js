'use strict';

const adapterEvidenceIds=[1,8,21,34,35,36,37,38,39,40,41,42,43,44,45,46];
function adapterEvidenceFields(index,config) {
  const fields=[
    field('authority','演示业务授权','已授权',['已授权','未授权']),
    field('action','受控动作',({1:'即时通讯文件发送',8:'邮件发送',21:'Webmail 发送',34:'网站上传',35:'网盘上传',
      36:'共享写入',37:'FTP 上传',38:'Git 推送',39:'USB 写入',40:'打印任务',41:'打印任务',
      42:'光盘写入',43:'蓝牙传输',44:'红外传输',45:'剪贴板跨应用',46:'授权截图'})[index]),
    field('target','受控目标',index===38?config.choice:'DEMO-TARGET'),
    field('file','合成对象名称','DEMO-FILE'),count('size','对象字节数',2048),
    field('format','对象真实类型','PDF',['PDF','TXT','ZIP','PNG']),
    field('finding','观察检测值','普通',['普通','敏感','未获检测结果']),
    field('receipt','目标端实际观察','已取得',['已取得','未取得','未知']),
    field('response','已配置响应','阻断',['审计','报警','阻断']),
    toggle('verified','场景已获演示适配确认',true)
  ];
  if ([8,21].includes(index)) fields.push(field('visible','邮件内容位置','附件',['正文','附件']),
    field('criterion','已授权检测条件','关键词',['关键词','正则','密级']));
  if (index===21||index===34) fields.push(field('browser','选定浏览器及版本','Edge / DEMO-V1'));
  if (index===34) fields.push(field('webAction','网站动作','上传',['上传','下载']));
  if (index===35) fields.push(field('storageMode','已确认网盘形态',config.form,['客户端','Web','本地通道']),
    field('cloudTarget','已确认业务目标','DEMO-TARGET'),
    count('limit','网盘单文件上限（字节）',0),field('restricted','禁止格式','无',['无','PDF','ZIP','PNG','TXT']));
  if (index===36) fields.push(field('share','授权 SMB 目标','DEMO-TARGET'),field('source','业务源路径','DEMO-SOURCE'));
  if (index===37) fields.push(field('whitelist','授权 FTP 白名单','FTP-DEMO-ALLOW'),
    field('criterion','已授权检测条件','关键词',['关键词','密级']));
  if ([39,40,41,42,43,44].includes(index)) fields.push(field('hardware','已确认演示设备','DEMO-DEVICE-01'));
  if ([40,41].includes(index)) fields.push(field('application','指定打印应用','DEMO-APP'),
    field('criterion','内容检测来源','文本',['文本','已授权 OCR']));
  if (index===42) fields.push(field('media','批准的模拟介质',config.choice,['CD','DVD']));
  if (index===45) fields.push(field('source','来源业务应用','DEMO-SOURCE'),
    field('clip','剪贴板动作',config.choice,['复制并粘贴','剪切并粘贴','仅复制']),
    field('criterion','判断口径','关键词',['关键词','密级']));
  if (index===46) fields.push(field('application','指定截屏来源','演示业务应用'));
  return fields;
}
function evaluateAdapterEvidence(index,config,input) {
  const result=(outcome,reason,fields={})=>({outcome,reason,fields});
  if (input.authority!=='已授权'||index===46&&config.choice==='未授权图像') return result('未采集','当前通道或事件范围未授权');
  if (index===44&&config.choice==='无适用设备') return result('不适用','尚无适用红外设备');
  if (!input.verified || index===34&&input.webAction==='下载' || index===36&&config.choice!=='SMB' ||
      index===37&&config.choice!=='FTP' || index===39&&config.choice!=='标准 USB 存储' ||
      index===43&&config.choice!=='蓝牙文件传输') {
    return result('待确认','此产品、运行形态或操作不在当前已验证适配范围');
  }
  const metadata={app:input.application || config.choice,appVersion:config.version,mode:config.form,
    target:input.target,targetObservation:input.receipt,fileType:input.format,fileSize:input.size,
    sourceLocation:input.source,deviceIdentifier:input.hardware,classification:input.finding};
  if ([40,41].includes(index)) Object.assign(metadata,{printJob:input.file,printer:input.hardware,printMode:index===40?'本地':'网络'});
  if (index===46) Object.assign(metadata,{captureId:input.file});
  const output=(status,reason,actual)=>result(status,reason,{...metadata,actual:actual || '未知'});
  if (index===45&&input.clip==='仅复制') return output('未传输','没有跨应用粘贴证据');
  if (index===46&&config.choice==='系统截图事件') return output('已记录','只记录系统截图事件，不采集图像','成功');
  if (index===46) return output(input.finding==='未获检测结果'?'无法判定':'已记录','仅对授权业务截图执行合成 OCR 观察');
  if (index===35&&(input.storageMode!==config.form||input.target!==input.cloudTarget) ||
      index===36&&input.target!==input.share || index===42&&input.media!==config.choice) {
    return output('范围外','目标、介质或运行形态与已批准配置不符');
  }
  const matchList=(raw,key)=>raw.split(/[,，]/).map(s=>s.trim().toLowerCase()).includes(key.trim().toLowerCase());
  if (index===37&&matchList(input.whitelist,input.target)||index===38&&matchList(config.choice,input.target)) {
    return output('白名单放行','目标命中允许清单',input.receipt==='已取得'?'成功':'未知');
  }
  if (input.finding==='未获检测结果') return output('无法判定','端点未返回有效检测结果');
  const violation=input.finding==='敏感'||index===38||index===35&&(input.limit>0&&input.size>input.limit||input.restricted===input.format);
  if (!violation) return input.receipt==='已取得'?output('模拟放行','目标端确认成功','成功'):
    output('无法确认','未确认目标获取普通对象');
  if (input.response==='审计') return output('已审计','记录违规样本，不宣称阻断');
  if (input.response==='报警'||!config.preControl||index===37) return output('报警','预警已记录，未宣称实际阻断');
  return input.receipt==='未取得'?output('模拟阻断','预操作和独立目标端观察均符合','阻断'):
    output('无法确认','独立目标证据未证明阻断');
}
function channelAdapterCheck(index,selected,config) {
  if (!config) return details('请先保存该编号配置',[['指标',selected.id]]);
  form('通道适配专项 · '+selected.id,adapterEvidenceFields(index,config),input=>{
    const result=evaluateAdapterEvidence(index,config,input);
    const event=api.event('通道管控',result.outcome==='未采集'?'未收集':input.file,selected.id+' '+input.action,
      result.outcome,result.reason);
    const record=api.save('events',{id:event.id,...result.fields});
    api.save('channelRuns',{requirement:selected.id,eventId:event.id,outcome:record.outcome,reason:record.reason,
      target:record.target,choice:config.choice,form:config.form});
    render();
    return record;
  },'执行适配校验');
}
