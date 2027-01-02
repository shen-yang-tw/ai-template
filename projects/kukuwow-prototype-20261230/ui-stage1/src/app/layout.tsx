import type { Metadata, Viewport } from 'next';
import './globals.css';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: '酷酷窩｜第一階段最上層 UI',
  icons: {
    icon: [{ url: `${basePath}/favicon.png`, type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // 刷新閃爍修復（2027-01-02）：靜態預渲染先畫預設客廳，React 載入後才讀
  // localStorage 跳到上次場景，會閃一下。同步 inline 腳本在首次繪製前
  // 先讀保存場景，套正確背景圖覆蓋並暫藏膠囊場景名；page.tsx 同步到
  // 保存場景後移除覆蓋，畫面不經過客廳。
  const initialSceneScript = `(function(){try{
    var scenes={"客廳":"/assets/room.webp","臥室":"/assets/scenes/bedroom.webp?v=20270102-scenes4-line","廚房":"/assets/scenes/kitchen.webp","浴室":"/assets/scenes/bathroom.webp?v=20270102-scenes4-line","庭院":"/assets/scenes/courtyard.webp?v=20270102-scenes4-line"};
    var scene=localStorage.getItem("kw_stage1_scene_v1");
    if(!scene||!scenes[scene])scene="客廳";
    var cat=localStorage.getItem("kw_stage2_scene_cat_v1")==="play"?"play":"home";
    document.documentElement.dataset.kwInitialScene=scene;
    document.documentElement.dataset.kwInitialSceneCat=cat;
    window.__kwInitialScene=scene;
    window.__kwInitialSceneCat=cat;
    if(cat==="play"||scene!=="客廳"){
      var bg="${basePath}"+(cat==="play"?"/assets/scenes/playground.webp":scenes[scene]);
      var st=document.createElement("style");st.id="kw-initial-scene-override";
      st.textContent=".scene-bg{background-image:url(\\""+bg+"\\")!important"+(scene==="浴室"&&cat==="home"?";background-position:38% center!important":"")+"}.scene-tabs .tab-main{visibility:hidden!important}";
      document.head.appendChild(st);
      var lk=document.createElement("link");lk.rel="preload";lk.as="image";lk.href=bg;document.head.appendChild(lk);
    }
  }catch(e){}})();`;
  return (
    <html lang="zh-Hant">
      <body>
        <script dangerouslySetInnerHTML={{ __html: initialSceneScript }} />
        {children}
      </body>
    </html>
  );
}
