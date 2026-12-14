import json, pathlib
p = pathlib.Path(__file__).resolve().parent.parent / "data" / "applications.json"
apps = json.loads(p.read_text(encoding="utf-8"))
C = {
"A01": ["vibration","FFT spectrum","bearing faults","remaining useful life","condition monitoring"],
"A02": ["surface defects","image classification","object detection","quality inspection","welding"],
"A03": ["topology optimization","stress analysis","lightweight design","constraints","truss structures"],
"A04": ["CFD","FEA","surrogate model","heat transfer","pressure drop"],
"A05": ["digital twin","IoT sensors","production scheduling","throughput","simulation"],
"A06": ["robot kinematics","grasping","reinforcement learning","computer vision","assembly"],
"A07": ["structural health","natural frequency","strain","modal analysis","damage detection"],
"A08": ["concrete cracks","image segmentation","drone inspection","corrosion","bridge maintenance"],
"A09": ["project scheduling","cost estimation","risk","construction management","regression"],
"A10": ["traffic flow","signal timing","congestion","transportation","time series"],
"A11": ["hydrology","rainfall runoff","flood forecasting","river gauge","water resources"],
"A12": ["soil mechanics","bearing capacity","foundations","SPT CPT tests","liquefaction"],
"A13": ["load forecasting","time series","smart meter","grid balancing","demand"],
"A14": ["transformer","dissolved gas","insulation faults","condition assessment","classification"],
"A15": ["short circuit","fault detection","power system protection","wavelet transform","transmission lines"],
"A16": ["solar power","wind power","renewable energy","weather forecast","grid scheduling"],
"A17": ["battery","state of charge","state of health","electric vehicles","capacity fade"],
"A18": ["smart meter","energy theft","anomaly detection","distribution losses","clustering"],
"A19": ["microcontrollers","embedded systems","quantisation","low power","on-device inference"],
"A20": ["wafer maps","PCB inspection","semiconductor yield","defect classification","image processing"],
"A21": ["modulation","wireless channel","spectrum sensing","IQ signals","digital communication"],
"A22": ["ECG","biomedical signals","signal filtering","arrhythmia","wearables"],
"A23": ["radar","micro-Doppler","target classification","spectrogram","signal processing"],
"A24": ["process monitoring","fault detection","multivariate data","reactors","distillation columns"],
"A25": ["soft sensor","product quality","process control","regression","instrumentation"],
"A26": ["reaction optimisation","experiment design","Bayesian optimisation","yield","process optimisation"],
"A27": ["molecular properties","materials screening","molecular graphs","computational chemistry","solubility"],
"A28": ["model predictive control","system identification","control systems","constraints","multivariable process"],
"A29": ["code generation","unit testing","software engineering","language models","bug detection"],
"A30": ["network security","intrusion detection","traffic flows","anomaly detection","malware"],
"A31": ["recommendation","collaborative filtering","embeddings","user behaviour","ranking"],
"A32": ["retrieval","text embeddings","question answering","information retrieval","document search"],
}
def seeds(a):
    t = [x.strip() for x in a["technique"].split(",")][0]
    n = a["name"]
    return [{"level":"Beginner","title":f"Explore a public dataset for: {n}","days":3},
            {"level":"Intermediate","title":f"Baseline {t} model for {n}","days":7},
            {"level":"Advanced","title":f"End-to-end prototype with evaluation and demo: {n}","days":14}]
for a in apps:
    a["concepts"] = C[a["id"]]
    a["project_seeds"] = seeds(a)
p.write_text(json.dumps(apps, indent=1, ensure_ascii=False), encoding="utf-8")
print(len(apps))
