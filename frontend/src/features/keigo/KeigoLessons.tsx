export function KeigoLessons() {
  return (
    <section className="quiz-card keigo-lessons" aria-labelledby="keigo-lessons">
      <h2 id="keigo-lessons">Learn how to choose the right keigo</h2>
      <p>Start with three questions: <strong>Who’s listening? Who’s doing the action? Who is the action directed toward?</strong> The same verb can change depending on the answers.</p>
      <details open>
        <summary><span lang="ja">丁寧語</span> · Be polite to the listener</summary>
        <p>Use <span lang="ja">です・ます</span> as a polite baseline with someone you don’t know well. This changes how you speak to the listener without necessarily honoring anyone mentioned in the sentence.</p>
        <p className="keigo-example" lang="ja">明日は休みです。月曜日に戻ります。</p>
        <p>“Tomorrow is a day off. I’ll be back on Monday.” More formal isn’t always better; ordinary polite speech fits many everyday exchanges.</p>
      </details>
      <details>
        <summary><span lang="ja">尊敬語</span> · Honor the person doing the action</summary>
        <p>Use respectful verbs for the person whose action you’re honoring. Common patterns include <span lang="ja">お読みになる</span> and <span lang="ja">ご利用になる</span>; learn irregular forms such as <span lang="ja">いらっしゃる</span> separately.</p>
        <p className="keigo-example" lang="ja">先生はもう論文をお読みになりましたか。</p>
        <p>“Have you read the paper yet, Professor?” The professor reads, so <span lang="ja">お読みになる</span> honors the professor. Avoid stacking forms mechanically; <span lang="ja">お読みになられる</span> is unnecessary here.</p>
      </details>
      <details>
        <summary><span lang="ja">謙譲語Ⅰ・謙譲語Ⅱ</span> · Describe your side’s actions</summary>
        <p><strong><span lang="ja">謙譲語Ⅰ</span></strong> honors the person an action is directed toward. Use forms such as <span lang="ja">お届けする、ご説明する、伺う</span> when your side acts toward someone you’re honoring.</p>
        <p className="keigo-example" lang="ja">見本は私が研究室までお届けします。</p>
        <p>“I’ll deliver the sample to your office.” The speaker delivers it; the recipient is the person being honored.</p>
        <p><strong><span lang="ja">謙譲語Ⅱ（丁重語）</span></strong> presents your side’s actions formally to the listener, even if the action isn’t directed toward them.</p>
        <p className="keigo-example" lang="ja">電車で参りました。</p>
        <p>“I came by train.” <span lang="ja">参る</span> is a formal way to describe your movement; <span lang="ja">伺う</span> can describe visiting someone you’re honoring.</p>
      </details>
      <details>
        <summary><span lang="ja">うち・そと</span> · Pay attention to who’s in your group</summary>
        <p>Speaking to a client as a company representative, treat your own manager as part of your side. Speaking directly to that manager, you can honor their action. Group boundaries depend on the situation and your role.</p>
        <p className="keigo-example" lang="ja">課長に直接：何時にお戻りになりますか。</p>
        <p className="keigo-example" lang="ja">取引先に：課長の佐藤は三時に戻ります。</p>
        <p>Both are polite. In the first you honor your manager; in the second you report your side’s schedule to a client.</p>
      </details>
      <details>
        <summary>Requests, permission, and common mix-ups</summary>
        <ul>
          <li><span lang="ja">ご確認いただけますか。</span> asks someone to check; <span lang="ja">確認いたします。</span> says you will check.</li>
          <li><span lang="ja">こちらにお名前をお書きください。</span> is a polite instruction. A request such as <span lang="ja">お書きいただけますか。</span> leaves more room for the listener to respond.</li>
          <li><span lang="ja">させていただく</span> is useful when your action involves someone’s permission or accommodation and you benefit from it. For a routine announcement, a plain <span lang="ja">いたします</span> often works better.</li>
          <li><strong><span lang="ja">美化語</span></strong> makes wording more polished, as in <span lang="ja">お茶・お菓子</span>. The prefix <span lang="ja">お</span> alone doesn’t tell you who’s being honored.</li>
        </ul>
      </details>
      <details>
        <summary>Quick-reference verb table</summary>
        <div className="quiz-history-scroll">
          <table>
            <thead><tr><th scope="col">Meaning</th><th scope="col">Respectful</th><th scope="col">Humble / formal for your side</th></tr></thead>
            <tbody>
              <tr><th scope="row">Say</th><td lang="ja">おっしゃる</td><td lang="ja">申す・申し上げる</td></tr>
              <tr><th scope="row">Go / come</th><td lang="ja">いらっしゃる・おいでになる</td><td lang="ja">参る・伺う（訪問）</td></tr>
              <tr><th scope="row">Be present</th><td lang="ja">いらっしゃる</td><td lang="ja">おる</td></tr>
              <tr><th scope="row">See / look</th><td lang="ja">ご覧になる</td><td lang="ja">拝見する</td></tr>
              <tr><th scope="row">Do</th><td lang="ja">なさる</td><td lang="ja">いたす</td></tr>
              <tr><th scope="row">Eat / drink</th><td lang="ja">召し上がる</td><td lang="ja">いただく</td></tr>
              <tr><th scope="row">Know</th><td lang="ja">ご存じだ</td><td lang="ja">存じる（事柄）・存じ上げる（人）</td></tr>
              <tr><th scope="row">Give / receive</th><td lang="ja">くださる（相手がくれる）</td><td lang="ja">差し上げる（与える）・いただく（受ける）</td></tr>
            </tbody>
          </table>
        </div>
        <p>These are common forms for the meanings shown. Check who is doing the action and what it is directed toward before substituting a verb.</p>
      </details>
      <p className="quiz-note">Reference: <a href="https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/keigo_tosin.pdf" target="_blank" rel="noreferrer">Agency for Cultural Affairs, 敬語の指針</a>.</p>
    </section>
  )
}
