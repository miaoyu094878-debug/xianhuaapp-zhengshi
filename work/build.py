import json, subprocess, sys, textwrap, os

# 中文翻译：按 ASR 句子顺序逐句对齐
ZH = {
 "v1.json": [
  "今晚睡前，请听完这段话",
  "看看明天会发生什么",
  "我已决定：我值得美好",
  "我已决定：光是存在就该有收入",
  "我不必辛苦努力才得到想要的",
  "它可以来得又快又轻松",
  "宇宙，让我看见能有多轻松",
  "让我看见想要的多快能到来",
  "我对此完全敞开、愿意接收",
  "我希望这周它就发生",
  "比我预期的更早发生",
  "我愿意它奇迹般地到来",
  "一切总是朝对我有利的方向发展",
  "无论当下看起来如何",
  "一切总是朝对我有利的方向发展",
  "无论当下看起来如何",
  "事情展开的方式让我太兴奋了",
  "因为我到处都看到征兆",
  "当我出于热爱而不是义务去做",
  "一切总是朝对我有利的方向发展",
  "如果你想超快地显化某件事",
  "去听我做的专属可视化音频",
  "在我的 App「Stella」里，关注我",
 ],
 "v2.json": [
  "你会成为那个赚几百万的富豪朋友",
  "那个人就是你",
  "我怎么知道一定会是你",
  "因为你还在看这个视频",
  "而算法不会把这类内容",
  "随便推给任何人",
  "它推给你，因为这就是你的宿命",
  "接下来三十秒，我要催眠你",
  "让你赚到几百万",
  "只有准备好了，再看这个视频",
  "准备让大量金钱进入你的人生",
  "收藏这个视频，然后闭上眼",
  "用鼻子深吸气，用嘴呼出",
  "这是你未来人生中普通的一个周二",
  "你自然地醒来",
  "不是因为闹钟在响",
  "根本没有闹钟",
  "你醒来，是因为阳光洒满房间",
  "每天你都能想几点醒就几点醒",
  "你脑中第一个念头不是工作",
  "而是：今天我想做点什么呢",
  "你慢慢地煮咖啡",
  "你想做什么就做什么，随时都行",
  "到了白天的某个时刻",
  "你决定去欧洲旅行一趟",
  "不需要等老板批准",
  "不用请假",
  "你想订机票就随时订",
  "于是你开始查航班",
  "你不会按价格排序",
  "你选最方便的那班，连价格都不看",
  "你早就不看价格，因为钱多得用不完",
  "你去给自己买衣服",
  "想买什么买什么，想去哪家去哪家",
  "而且从不看价钱",
  "你走在家里，然后想起",
  "这个画面曾出现在你的愿景板上，而现在就是你的现实",
  "你看着自己的生活，发现自己一直都拥有它",
  "也曾有那些日子，看起来一切都没用",
  "在你快放弃时，看看现在的生活，会发现这就是你从未放弃的结果",
  "意识到：这个版本的你，并非从未害怕",
  "也不是从未怀疑",
  "而是害怕了却依然出现",
  "明天醒来，我要你在现实中寻找证据，证明你正在成为她",
  "明天你会看到证据：人们愿意为你而来",
  "机会就在你周围，你离那个版本的自己又近了一步",
  "如果你也想要这样的专属可视化",
  "可以在我的 App「Stella」免费领取",
  "试试看，然后回来找我",
  "告诉我你的感受",
  "感谢观看",
 ],
}

MARGINV = {"v1.json": 264, "v2.json": 324}
FONTSIZE = {"v1.json": 24, "v2.json": 26}
SRC = {
 "v1.json": "/workspace/.uploads/37f2bdb9-d2ad-4bc2-b7d6-8f6ddea401e9_v12044gd0000d6l1d0vog65vnfkju5e0.MP4",
 "v2.json": "/workspace/.uploads/5864a86b-6045-45f8-8ec3-d7e1ab6aec60_v12044gd0000d97uhivog65ivup70i60.MP4",
}
OUT = {"v1.json": "/workspace/睡前肯定语_中文字幕.mp4",
       "v2.json": "/workspace/财富催眠可视化_中文字幕.mp4"}


def wrap(s, width=16):
    if len(s) <= width:
        return [s]
    cut = width
    for i in range(min(width, len(s) - 1), 6, -1):
        if s[i - 1] in "，。：、；！？":
            cut = i
            break
    first, second = s[:cut], s[cut:]
    # 避免第二行以标点开头
    while second and second[0] in "，。：、；！？":
        first += second[0]
        second = second[1:]
    return [first, second] if second else [first]


def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"


for key, zh in ZH.items():
    cues = json.load(open(f"/workspace/work/{key}"))
    assert len(cues) == len(zh), (key, len(cues), len(zh))
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 576
PlayResY: 1024
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: CN,Noto Sans CJK SC,{FONTSIZE[key]},&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,0.6,0,1,2.6,0.8,2,24,24,{MARGINV[key]},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    for i, (c, t) in enumerate(zip(cues, zh)):
        end = c["end"]
        if i + 1 < len(cues):
            end = min(end, cues[i + 1]["start"]) if cues[i + 1]["start"] >= c["start"] + 0.4 else end
        body = r"\N".join(wrap(t))
        lines.append(f"Dialogue: 0,{ts(c['start'])},{ts(end)},CN,,0,0,0,,{body}")
    ass = f"/workspace/work/{key}.ass"
    open(ass, "w").write(head + "\n".join(lines) + "\n")
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", SRC[key],
           "-vf", f"ass={ass}", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy",
           "-movflags", "+faststart", OUT[key]]
    subprocess.run(cmd, check=True)
    print("done", OUT[key], os.path.getsize(OUT[key]) // 1024 // 1024, "MB")
