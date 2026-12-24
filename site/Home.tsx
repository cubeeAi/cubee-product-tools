import {useState} from "react";
import {Link} from "@rspress/core/theme";
import {ArrowRight, BookOpen, Check, ChevronRight, Copy, FileCode2, LampDesk,
  Monitor, PackageCheck, Smartphone, Terminal} from "lucide-react";
import {name, version} from "../package.json";

const templates = [
  {id:"lamp", label:"智能台灯", icon:LampDesk},
  {id:"blank", label:"空白工程", icon:FileCode2},
];
const guides = [
  {title:"本地预览", detail:"切换在线、只读和超时等场景", icon:Monitor, link:"/guide/preview"},
  {title:"构建与验包", detail:"生成 ZIP，核对版本和权限", icon:PackageCheck, link:"/guide/build"},
  {title:"App 调试", detail:"本地导入或扫码传输同一份 ZIP", icon:Smartphone, link:"/guide/app"},
];

/** 只拼接可复制的本地命令。工程名遵循 create 的字符约束，不将任意输入带进终端。 */
function QuickCreate() {
  const [project, setProject] = useState("my-light");
  const [template, select] = useState("lamp");
  const [status, notify] = useState("");
  const valid = /^[a-z0-9][a-z0-9_-]*$/.test(project);
  const command = valid ? [
    "npm exec --package=" + name + "@" + version + " -- cubee-product create " + project + " --template " + template,
    "cd " + project,
    "npm ci",
    "npm run dev",
  ].join("\n") : "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      notify("已复制");
    } catch {
      notify("请手动复制");
    }
  }
  return <section className="creator" aria-label="生成创建命令">
    <div className="creator-heading"><strong>创建产品工程</strong><span>Node.js ≥ 22.12</span></div>
    <div className="templates" role="group" aria-label="工程模板">
      {templates.map(({id, label, icon: Icon}) =>
        <button key={id} aria-pressed={template===id} onClick={()=>{select(id);notify("");}}>
          <Icon size={19}/>{label}
        </button>)}
    </div>
    <label>工程名<input value={project} spellCheck={false} autoCapitalize="none"
      aria-invalid={!valid} aria-describedby="project-hint" onChange={e=>{setProject(e.target.value);notify("");}}/></label>
    <p id="project-hint" role="status">{!valid ? "以小写字母或数字开头，仅可再用小写字母、数字、短横线和下划线。" :
      template==="lamp" ? "包含调光、场景切换、设备信息和模拟数据。" : "只显示设备名称，不申请属性读写权限。"}</p>
    <div className="commands">
      <div><Terminal size={17}/>终端<button onClick={copy} disabled={!valid} aria-live="polite">
        {status==="已复制"?<Check size={15}/>:<Copy size={15}/>}{status || "复制命令"}
      </button></div>
      <pre><code>{command || "请先填写有效的工程名"}</code></pre>
    </div>
  </section>;
}

/** 从创建脚本进入本地开发流程，平台写入操作只在单独的发布指南中说明。 */
export default function Home() {
  return <main className="tools">
    <section className="hero">
      <div className="intro">
        <h1>Cubee <em>Tools</em><small>v{version}</small></h1>
        <h2>产品控制台开发工具</h2>
        <p>从一盏模拟台灯开始，在本机调试设备控制。<br/>用同一份 ZIP 预览、验包，再交给 App 调试。</p>
        <div className="actions">
          <Link href="/guide/start">快速开始 <ArrowRight size={18}/></Link>
          <Link href="/cli"><BookOpen size={18}/>命令参考</Link>
        </div>
      </div>
      <QuickCreate/>
    </section>
    <section className="steps">
      <h2>开发指南</h2>
      <nav aria-label="产品开发流程">{guides.map(({title,detail,icon: Icon,link})=>
        <Link href={link} key={link}><i><Icon size={22}/></i>
          <span>{title}<small>{detail}</small></span><ChevronRight size={18}/>
        </Link>)}</nav>
    </section>
  </main>;
}
