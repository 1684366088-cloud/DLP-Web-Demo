'use strict';

const assetActionChoices={
  5:['创建','读取','修改','删除'],6:['复制','移动','重命名','另存'],
  7:['实际操作','发送','上传','接收','下载','仅读取或访问','仅尝试'],
  8:['复制','剪切','粘贴'],9:['提交打印','取消打印'],10:['业务截图'],
  11:['接入','文件复制','拔出'],
  12:['实际操作','发送','仅尝试','仅读取或访问','取消']
};
function assetObservationFields(index,entry) {
  const fields=[];
  if (index===1 || index===2) fields.push(field('login','观测业务登录标识',entry.detail[index===1?4:2]));
  if (index===3) fields.push(field('process','观测进程',entry.detail[1]));
  if ([8,9,10,11].includes(index)) fields.push(toggle('supported','模拟接口可提供结果',true));
  if (index===8) fields.push(toggle('sensitive','合成文字含敏感标记',true));
  if (index===10) fields.push(toggle('captured','事件属于授权业务截图',true));
  if (index===12) fields.push(field('delivery','目标端观察','无独立回执',['无独立回执','确认已取得','确认未取得']));
  return fields;
}
function evaluateAsset(index,entry,input,previous) {
  const {scenario,observed}=input;
  const details=entry.detail;
  const result=(outcome,reason,attributes={},attachment)=>({outcome,reason,attributes,attachment});
  const normal=(attributes={},attachment)=>result(observed,'结果来自授权业务事件',attributes,attachment);
  if (!entry.authorized) return result('未采集','不在授权企业范围');
  if ([1,2].includes(index) && input.login.toLowerCase()!==details[index===1?4:2].toLowerCase()) {
    return result('未采集','业务账号未与当前资产授权绑定');
  }
  if (index===1) return normal({terminalName:details[0],deviceIdentifier:details[1],osVersion:details[2],
    terminalIp:details[3],account:details[4]});
  if (index===2) return normal({department:details[1],account:details[2],businessName:details[0]});
  if (index===3) {
    if (input.process.toLowerCase()!==details[1].toLowerCase()) return result('未采集','未识别授权应用进程');
    const context={app:details[0],process:details[1],appVersion:details[2],appGroup:details[3]};
    return details[4]==='黑名单'?result('报警','命中已授权的应用组黑名单',context):normal(context);
  }
  if ([8,9,10,11].includes(index)&&!input.supported) return result('无法确认','模拟接口不可获得此行为的结果');
  if (index===8) {
    if (!input.sensitive) return result('未采集','普通文字不进入敏感剪贴板记录');
    return normal({app:details[0],sourceLocation:details[0],target:details[1],classification:'敏感'});
  }
  if (index===9) {
    const fields={printJob:details[0],printer:details[1],printMode:details[2],printSource:details[3]};
    return scenario==='取消打印'?result('取消','模拟打印任务已取消',fields):normal(fields);
  }
  if (index===10) {
    return input.captured?normal({app:details[1],captureId:details[0],evidenceSummary:'仅记录授权截图事件元数据'}):
      result('未采集','截图不在授权业务范围');
  }
  if (index===11) {
    if (details[1]!=='USB存储') return result('不适用','本指标仅覆盖 USB 存储');
    const context={deviceIdentifier:details[0],sourceLocation:details[3]};
    if (observed!=='成功') return normal(context);
    if (scenario==='接入') return normal(context,true);
    if (!previous) return result('失败','当前未确认该设备已接入',context);
    return normal(context,scenario==='拔出'?false:undefined);
  }
  if (scenario==='仅尝试') return result('尝试','缺少实际完成凭据');
  if (scenario==='取消') return result('取消','操作取消，未作成功记录');
  if (['读取','仅读取或访问'].includes(scenario)) return result('已审计','读取或访问未作为外传成功',index===5?{filePath:details[1],app:details[2]}:{});
  if (index===12 && ((observed==='阻断'&&(!input.receipt||input.delivery!=='确认未取得')) ||
      (scenario==='发送'&&observed==='成功'&&(!input.receipt||input.delivery!=='确认已取得')))) {
    return result('无法确认','未获得与声称结果一致的目标端证据');
  }
  if (index!==12 && (observed==='阻断'||index===7&&observed==='成功')&&!input.receipt) {
    return result('无法确认','缺少模拟目标端凭据');
  }
  return normal({
    4:{filePath:details[1],fileType:details[2],fileSize:Number(details[3]),fileFingerprint:details[4],fileModified:details[5]},
    5:{filePath:details[1],app:details[2]},
    6:{sourceLocation:details[1],target:details[2]},
    7:{channel:details[1],target:details[2],direction:['接收','下载'].includes(scenario)?'入站':'出站'},
    12:{targetObservation:input.delivery}
  }[index]);
}
function assetEvent(index,id,entry,input) {
  const detail=Array.from({length:6},(_,i)=>entry['detail'+i]);
  const key=entry.terminal+'/'+detail[0];
  const previous=api.list('assetAttachments').find(record=>record.id===key)?.connected;
  const result=evaluateAsset(index,{...entry,detail},input,previous);
  const retain=result.outcome!=='未采集';
  const actor=index===2?detail[0]:entry.actor;
  const event=api.event('资产与行为',retain?detail[0]:'未收集',id+' '+input.scenario,result.outcome,result.reason,
    retain?entry.terminal:'—',retain?actor:'未收集');
  if (!retain) return event;
  if (result.attachment!==undefined) api.save('assetAttachments',{id:key,connected:result.attachment});
  return api.save('events',{id:event.id,actual:result.outcome,evidenceSummary:input.receipt?'已记录模拟目标端凭据':'未记录目标端凭据',
    ...result.attributes});
}
