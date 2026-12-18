'use strict';

const deploymentProfiles = [
  ['Windows 构建号','10 22H2 / 11 24H2','x64','兼容通道'],
  ['macOS 版本','演示版本','arm64','签名及授权记录'],
  ['国产 Linux 发行版及版本','统信 UOS V20','x64','架构和兼容范围'],
  ['管理平台版本','DEMO-WEB','三类客户端','兼容清单编号'],
  ['服务器系统','DEMO-SERVER','私有化','数据库、网络端口及访问范围'],
  ['客户端版本','DEMO-CLIENT','手动更新','生命周期操作条件'],
  ['状态超时阈值','5 分钟（演示）','按终端分组','通信来源'],
  ['离线范围','演示本地通道','最近发布快照','缓存策略和事件补传'],
  ['证书部署方式','预置演示证书','证书更新','管理端身份校验'],
  ['授权维护范围','仅明确授权管理员','正常启动模式','拆卸/维护流程']
];
const assetProfiles = [
  ['终端资产',['设备名称','唯一设备编号','系统版本','虚构 IP','登录名'],'终端登记'],
  ['用户资产',['企业用户','部门','邮箱或域账号','关联终端'],'授权用户登记'],
  ['应用资产',['应用名称','进程名','版本','应用组','名单类型'],'授权应用登记'],
  ['文件资产',['文件名','业务路径','真实格式','大小字节','虚构指纹','修改时间'],'文件资产登记'],
  ['基础操作',['文件名','业务目录','应用名称','动作'],'创建、读取、修改或删除'],
  ['文件流转',['文件名','源路径','目标路径','动作'],'复制、移动或重命名'],
  ['传输操作',['文件名','通道','目的端','传输方向'],'发送、上传、接收或下载'],
  ['剪贴板操作',['授权来源应用','目标应用','动作','预设结果'],'复制、剪切或粘贴'],
  ['打印操作',['打印任务编号','打印机','本地或网络','结果来源'],'已授权打印任务'],
  ['截屏操作',['业务截图编号','应用','授权范围'],'系统或应用截图事件'],
  ['外设操作',['设备登记编号','类型','动作','源或目标'],'接入、复制或拔出'],
  ['操作结果',['结果事件编号','操作类型','目标端模拟凭据'],'验证操作结果']
];
function endpointProfilesPage() {
  const rows = req.filter(r=>r.id.startsWith('1.'));
  const selected = rows.find(r=>r.id===location.hash.split('/')[1]) || rows[0];
  const index = Number(selected.id.split('.')[1]);
  const [first,example,mode,description] = deploymentProfiles[index-1];
  const current = api.list('deploymentProfiles').find(entry=>entry.id===selected.id);
  const picker = DlpUI.control({key:'endpointRequirement',label:'终端部署指标',value:selected.id,
    options:rows.map(row=>[row.id,row.id+' '+row.title])});
  picker.onchange=()=>{location.hash='terminal/'+picker.value;};
  function configure() {
    form('配置终端指标 · '+selected.id,[
      field('value',first,current?.value || example),field('mode','配置范围',current?.mode || mode),
      field('entry',description,current?.entry || 'DEMO-CONFIRM'),
      field('terminal','演示终端',current?.terminal || terminalIds()[0],terminalIds()),
      toggle('authorized','演示前置条件已确认',current?.authorized)
    ],data=>update('deploymentProfiles',{...data,id:selected.id}));
  }
  function verify() {
    if (!current) return details('请先配置终端指标',[['编号',selected.id]]);
    const options = index===6?['安装','配置','手动更新','授权卸载']:
      index===8?['断网','恢复连接']:index===10?['尝试非授权卸载','管理员维护']:
      ['前置条件完整','前置条件异常'];
    form('验证终端指标 · '+selected.id,[
      field('scene','验证动作',options[0],options),
      toggle('check','模拟身份、授权或资源已核对',true)
    ],({scene,check})=>{
      const verified = current.authorized && check;
      let status = verified?'已记录':'待确认';
      let reason = verified?'模拟前置条件已核对':'授权、身份或资源尚未确认';
      if (scene==='前置条件异常') {status='无法确认';reason='模拟部署依赖或通信异常';}
      if (scene==='尝试非授权卸载') {status='拒绝';reason='正常启动模式下，仅授权管理员可维护';}
      if (index===6 && scene==='授权卸载' && !verified) status='拒绝';
      if (index===8 && verified) return operate(()=>api.changeTerminal(current.terminal,scene==='断网'?'离线':'在线'));
      return operate(()=>api.event('终端',current.terminal,selected.id+' '+scene,status,reason));
    },'验证终端条件');
  }
  return panel('部署与终端能力确认',group(picker,button('配置终端指标',configure,true),button('模拟部署或操作',verify)),
    table(['评审条件','范围','证据'],[[current?.value || '待配置',current?.mode,current?.entry]]),
    el('p','签名、证书、安装、卸载和兼容判断均使用人工登记的模拟条件。','muted'));
}

function assetScenePage() {
  const rows = req.filter(r=>r.id.startsWith('2.'));
  const selected = rows.find(r=>r.id===location.hash.split('/')[1]) || rows[0];
  const index = Number(selected.id.split('.')[1]);
  const [title,labels] = assetProfiles[index-1];
  const picker = DlpUI.control({key:'assetRequirement',label:'资产行为指标',value:selected.id,
    options:rows.map(row=>[row.id,row.id+' '+row.title])});
  picker.onchange=()=>{location.hash='assets/'+picker.value;};
  const records = api.list('assetEntries').filter(entry=>entry.requirement===selected.id);
  const fileFilter=index===4?(api.list('assetFilters').find(x=>x.id===selected.id) || {}):{};
  const choices=assetActionChoices;
  function fileMatches(record) {
    const {name,format,minimum,after}=fileFilter;
    if (!Object.keys(fileFilter).length) return true;
    const search=(name || '*').toLowerCase();
    const filename=record.detail0.toLowerCase();
    const parts=search.split('*');
    let cursor=0;
    const nameMatches=parts.length===1?filename===search:
      filename.startsWith(parts[0])&&filename.endsWith(parts.at(-1))&&parts.every(part=>{
        const next=filename.indexOf(part,cursor);
        if (next<0) return false;
        cursor=next+part.length;
        return true;
      });
    return nameMatches&&(!format||record.detail2.toLowerCase()===format.toLowerCase())&&
      Number(record.detail3)>=(minimum || 0)&&(!after||record.detail5>=after);
  }
  function filters() {
    form('文件资产组合过滤',[
      {...field('name','文件名通配符',fileFilter.name || '*'),required:false},
      {...field('format','真实类型筛选',fileFilter.format),required:false},
      count('minimum','最小文件字节',fileFilter.minimum ?? 0),
      {...field('after','起始修改日期',fileFilter.after),type:'date',required:false}
    ],data=>update('assetFilters',{...data,id:selected.id}),'应用资产条件');
  }
  function edit() {
    const options={
      3:{4:['白名单','黑名单','仅登记']},
      9:{2:['本地','网络']},
      11:{1:['USB存储','其他外设']}
    }[index] || {};
    form('登记资产行为 · '+selected.id,[
      ...labels.map((label,i)=>field('detail'+i,label,options[i]?.[0] || 'DEMO-'+(i+1),options[i])),
      field('actor','授权业务主体','演示员工'),field('terminal','关联终端',terminalIds()[0],terminalIds()),
      toggle('authorized','授权企业范围内',true)
    ],p=>{
      if (index===4 && !/^\d+$/.test(p.detail3)) throw Error('文件大小字节应为非负整数');
      if (index===1 && records.some(row=>row.detail1===p.detail1)) throw Error('设备标识已登记');
      if (index===2 && records.some(row=>row.detail2.toLowerCase()===p.detail2.toLowerCase())) throw Error('业务账号已登记');
      update('assetEntries',{...p,requirement:selected.id,title});
    });
  }
  function run(entry) {
    form('验证资产行为 · '+selected.id,[
      field('scenario','模拟行为',index===5?'读取':choices[index]?.[0] || '实际操作',
        choices[index] || ['实际操作','仅读取或访问','仅尝试']),
      field('observed','实际结果','成功',['成功','失败','阻断','无法确认','尝试','取消']),
      {...field('receipt','模拟目标端证据'),required:false},
      ...assetObservationFields(index,{detail:Array.from({length:6},(_,i)=>entry['detail'+i])})
    ],input=>operate(()=>assetEvent(index,selected.id,entry,input)),'记录并验证');
  }
  return panel('资产字段与行为证据',group(picker,button('登记资产行为',edit,true)),
    index===4?group(button('配置资产筛选',filters),button('清除资产条件',()=>update('assetFilters',{
      id:selected.id,name:'*',format:'',minimum:0,after:''
    }))):el('span'),
    list([...labels,'主体','终端','操作'],index===4?records.filter(fileMatches):records,r=>[
      ...labels.map((_,i)=>r['detail'+i]),r.actor,r.terminal,button('验证资产行为',()=>run(r))
    ]));
}
