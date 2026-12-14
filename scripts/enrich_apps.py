"""Single source for concepts and project seeds of ALL applications (A01-A69).
Also appends the base records of A33+ from scripts/new_apps_data.py when missing, then rewrites data/applications.json.
Run: python scripts/enrich_apps.py"""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from new_apps_data import NEW
p = ROOT / "data" / "applications.json"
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
"A33": ["additive manufacturing","melt pool","layer defects","thermal imaging","process monitoring"],
"A34": ["tool wear","machining","cutting force","spindle current","remaining useful life"],
"A35": ["HVAC","building energy","thermal model","model predictive control","occupancy"],
"A36": ["internal combustion engine","emissions","calibration","surrogate model","design of experiments"],
"A37": ["GD&T","point cloud","metrology","tolerance","CAD comparison"],
"A38": ["BIM","IFC","clash detection","quantity take-off","construction planning"],
"A39": ["earthquake damage","remote sensing","change detection","semantic segmentation","disaster response"],
"A40": ["pavement","road roughness","pothole detection","smartphone sensors","asset management"],
"A41": ["water distribution","leak detection","district metering","pressure transients","demand forecasting"],
"A42": ["photogrammetry","point cloud","LiDAR","digital elevation model","structure from motion"],
"A43": ["inverter","power electronics","switch faults","DC-link capacitor","fault diagnosis"],
"A44": ["microgrid","energy storage","reinforcement learning","dispatch","tariff"],
"A45": ["sensorless control","induction motor","observer","PI tuning","motor drive"],
"A46": ["voltage stability","contingency analysis","phasor measurements","security assessment","load flow"],
"A47": ["EV charging","demand forecasting","charger siting","smart charging","distribution grid"],
"A48": ["analog design","transistor sizing","SPICE","surrogate model","op-amp"],
"A49": ["placement and routing","EDA","congestion","timing prediction","floorplanning"],
"A50": ["antenna design","S-parameters","electromagnetic simulation","RF components","optimisation"],
"A51": ["sensor fusion","Kalman filter","LiDAR","3D object detection","autonomous driving"],
"A52": ["speech enhancement","noise suppression","spectrogram","audio processing","denoising"],
"A53": ["catalyst","adsorption energy","DFT","active learning","surface chemistry"],
"A54": ["crystal structure","polymorphism","lattice energy","pharmaceutical solids","structure prediction"],
"A55": ["pipeline","leak detection","negative pressure wave","acoustic sensing","transients"],
"A56": ["refinery planning","linear programming","blending","scheduling","yield models"],
"A57": ["polymers","glass transition","molecular fingerprints","structure-property","SMILES"],
"A58": ["HAZOP","process safety","incident reports","text mining","risk assessment"],
"A59": ["flare","emissions","air quality","combustion efficiency","environmental monitoring"],
"A60": ["fermentation","bioreactor","biomass estimation","fed-batch","soft sensor"],
"A61": ["log parsing","AIOps","anomaly detection","root cause analysis","sequence models"],
"A62": ["vulnerability detection","static analysis","code embeddings","fuzzing","software security"],
"A63": ["compiler optimisation","autotuning","intermediate representation","performance prediction","program features"],
"A64": ["learned index","query optimiser","cardinality estimation","join order","databases"],
"A65": ["speech recognition","MFCC","CTC","acoustic model","language model"],
"A66": ["fraud detection","imbalanced data","transactions","precision and recall","graph features"],
"A67": ["dialogue system","intent classification","slot filling","language models","knowledge grounding"],
"A68": ["process scheduling","workload prediction","cache replacement","autoscaling","resource management"],
"A69": ["IoT","edge computing","MQTT","streaming analytics","federated learning"],
}

# (Beginner 3-5 days, Intermediate 7-10 days, Advanced 14-21 days)
S = {
"A01": [("Plot FFT spectra of healthy and faulty bearings from the Case Western Reserve bearing vibration data",3,),("Train a random forest on spectral features to classify bearing faults in the CWRU vibration data",8),("Build an RUL estimator with an LSTM on the NASA IMS bearing run-to-failure data and compare it with a health-index threshold",16)],
"A02": [("Classify six steel surface defect types in the NEU surface defect images with a small CNN",3),("Fine-tune a pretrained ResNet on public weld X-ray or surface images and report per-class recall",8),("Train a YOLO detector on a public metal surface defect set and measure inference speed on a CPU",16)],
"A03": [("Optimise a 2D cantilever beam with a SIMP topology optimisation script and plot the density result",4),("Train a small CNN to predict optimised topologies from load and boundary condition images generated by a SIMP solver",9),("Build a generative design loop that proposes bracket shapes and checks stress with a linear FEA solver",18)],
"A04": [("Sample 2D heat conduction cases with a finite difference script and plot temperature fields",3),("Train a neural-network surrogate of pressure drop in pipe flow from simulated or open CFD data and compare it with the solver",9),("Build a physics-informed neural network for steady flow past a cylinder and compare it with an OpenFOAM or similar baseline",18)],
"A05": [("Simulate a single-machine queue in Python with SimPy and plot throughput against arrival rate",3),("Build a discrete-event model of a three-station line and fit a regressor that predicts throughput from machine settings",8),("Create a digital twin that ingests simulated sensor streams and re-schedules jobs with a dispatching rule learned by reinforcement learning",18)],
"A06": [("Compute forward kinematics of a 2-link arm and visualise reachable workspace",3),("Train a grasp success classifier on the public Cornell grasping dataset images",9),("Train a PPO policy for a pick-and-place task in a PyBullet or MuJoCo simulation and test its robustness to object position noise",18)],
"A07": [("Extract natural frequencies from simulated acceleration data of a beam using FFT",3),("Detect stiffness loss in a simulated frame by training a classifier on modal frequency shifts",9),("Detect damage in the public Z24 bridge or similar benchmark vibration data with an autoencoder and report false alarms",17)],
"A08": [("Label and plot concrete crack images from the public SDNET2018 or METU crack data",3),("Train a U-Net to segment cracks in public concrete images and report IoU",9),("Build a pipeline that tiles drone images, detects cracks, and estimates crack width in pixels",17)],
"A09": [("Fit a linear regression to predict project duration from size and complexity in a public construction cost dataset",3),("Train gradient boosting to predict cost overrun from project attributes and rank the most important factors",8),("Combine Monte Carlo schedule simulation with a learned delay-risk model for a sample building project",15)],
"A10": [("Plot hourly traffic counts from a public city traffic open dataset and find peak patterns",3),("Forecast 15-minute traffic flow on the METR-LA or PeMS public sensors with an LSTM",9),("Train a reinforcement-learning signal controller in SUMO for a four-way junction and compare it with fixed timing",18)],
"A11": [("Plot rainfall and river discharge from a public gauge dataset such as CAMELS and fit a simple linear lag model",3),("Train an LSTM to forecast daily streamflow for one CAMELS basin and compare it with a persistence baseline",9),("Build a multi-basin flood early-warning prototype with probabilistic forecasts and threshold alerts",17)],
"A12": [("Explore SPT blow count against depth from open borehole logs and fit a simple regression",3),("Predict undrained shear strength from CPT readings using random forest on a public CPT database",9),("Build a liquefaction triggering classifier from public earthquake case-history data and compare it with a standard simplified method",16)],
"A13": [("Plot hourly electricity demand from a public utility dataset and fit a seasonal naive forecast",3),("Forecast day-ahead city load with gradient boosting using calendar and temperature features",8),("Build a probabilistic day-ahead load forecaster with a temporal fusion or LSTM model and evaluate it on a held-out year",16)],
"A14": [("Compute Duval triangle gas ratios from a public DGA table and classify faults by rule",3),("Train an SVM or random forest on public DGA records to classify transformer fault types",8),("Compare ML classifiers with IEC ratio methods on imbalanced DGA data and add uncertainty estimates",15)],
"A15": [("Simulate a three-phase line short circuit in Python and plot fault current waveforms",4),("Classify fault type (LG, LL, LLG, LLLG) from wavelet features of simulated currents",9),("Train a CNN to classify and localise faults on the IEEE 9-bus model from simulated waveforms and test noise robustness",17)],
"A16": [("Plot solar irradiance and PV output from a public NREL dataset and fit a clear-sky baseline",3),("Forecast hourly PV power with gradient boosting using weather forecast features",8),("Forecast wind farm output from public SCADA and numerical weather data with an LSTM and compare against persistence",16)],
"A17": [("Plot capacity fade curves from the public NASA lithium-ion battery dataset",3),("Estimate state of health from voltage curve features in the NASA battery data using regression",8),("Predict remaining cycle life from the first 100 cycles of the public Severson battery dataset with a neural network and an elastic net baseline",17)],
"A18": [("Cluster household consumption profiles from a public smart meter dataset to see typical load shapes",3),("Detect injected theft patterns in public smart meter data with an isolation forest",8),("Build a theft detector on the public SGCC style dataset with a CNN and evaluate on imbalanced classes",15)],
"A19": [("Run a pretrained keyword spotting model from the Google Speech Commands data on a laptop and measure latency",3),("Quantise a small CNN to int8 with TensorFlow Lite Micro and compare accuracy and memory",9),("Deploy a gesture or keyword model on a Cortex-M board and report latency and energy per inference",17)],
"A20": [("Visualise defect patterns in the public WM-811K wafer map dataset",3),("Train a CNN to classify wafer map defect patterns in the WM-811K data",9),("Detect PCB defects in the public DeepPCB images with a YOLO model and compare with classical template matching",16)],
"A21": [("Generate noisy QPSK and 16-QAM signals in Python and plot constellations",3),("Classify modulation types from the RadioML IQ samples with a CNN",9),("Build a neural channel estimator or spectrum sensing detector and compare it with an LMMSE or energy detector baseline",17)],
"A22": [("Plot and filter ECG records from the MIT-BIH arrhythmia database",3),("Classify heartbeat types in MIT-BIH ECG records with a 1D CNN",9),("Build a wearable-style arrhythmia detector with patient-wise cross-validation and a small quantised model",17)],
"A23": [("Generate a micro-Doppler spectrogram of a simulated walking person and plot it",4),("Classify human activities from public radar spectrogram data with a CNN",9),("Detect and classify targets in a public FMCW radar dataset such as RADIal or CARRADA with range-Doppler processing and a deep model",18)],
"A24": [("Plot the Tennessee Eastman Process normal and fault runs and inspect which variables change",3),("Detect faults in the Tennessee Eastman data with PCA T2 and SPE statistics",8),("Train an autoencoder or CNN fault classifier on Tennessee Eastman data and compare it with PCA",16)],
"A25": [("Fit a PLS regression soft sensor on the public debutanizer column dataset",3),("Build an LSTM soft sensor for the debutanizer or sulfur recovery data and compare it with PLS",9),("Add drift detection and online updating to a soft sensor on a public industrial process dataset",16)],
"A26": [("Plot yield against temperature in a small public reaction dataset and fit a quadratic response surface",3),("Run Bayesian optimisation with a Gaussian process on a simulated reactor yield function and compare it with grid search",8),("Optimise a multi-objective reaction (yield and impurity) using the public Buchwald-Hartwig or similar reaction dataset and active learning",16)],
"A27": [("Compute molecular descriptors with RDKit for the ESOL solubility dataset",3),("Train a random forest on fingerprints to predict solubility in the ESOL or FreeSolv data",8),("Train a graph neural network on MoleculeNet datasets and compare it with a fingerprint baseline",17)],
"A28": [("Identify a first-order-plus-dead-time model from simulated step response data",4),("Implement a linear MPC for a simulated two-tank system with constraints",9),("Train a neural network model of a CSTR from simulation data and use it inside a nonlinear MPC compared with PID",18)],
"A29": [("Generate unit tests for ten small Python functions using a code language model and check coverage",3),("Evaluate a code model on the public HumanEval benchmark and analyse failed cases",8),("Build a test-generation assistant that proposes tests, runs them and repairs failures on an open-source repository",17)],
"A30": [("Explore the public NSL-KDD or CIC-IDS flow records and plot attack class counts",3),("Train a random forest intrusion classifier on CIC-IDS flows and evaluate on unseen attack types",8),("Build an anomaly-based detector with an autoencoder on network flows and measure detection against false alarm rate",16)],
"A31": [("Build a popularity and item-similarity recommender on the MovieLens 100K ratings",3),("Train matrix factorisation on MovieLens and compare it with item-based collaborative filtering using ranking metrics",8),("Build a two-tower retrieval and re-ranking recommender on a public implicit-feedback dataset and measure recall at k",17)],
"A32": [("Build a keyword search over a set of public PDF lecture notes",3),("Create a retrieval pipeline with sentence embeddings and a vector index over a public document set and measure recall at k",9),("Build a RAG question answering system with citations over technical standards or manuals and evaluate faithfulness",18)],
"A33": [("Classify powder-bed layer images as normal or defective using a small public additive manufacturing image set",4),("Train a CNN on melt-pool thermal images to detect keyhole and lack-of-fusion events",9),("Build a layer-wise defect detection pipeline fusing camera images and laser logs, with a stop-or-continue decision rule",18)],
"A34": [("Plot flank wear against cutting time in the public NASA milling wear dataset",3),("Predict tool wear from spindle current and vibration features in the NASA milling data with gradient boosting",8),("Train an LSTM on the PHM 2010 milling data to predict remaining tool life and test on unseen cutters",16)],
"A35": [("Plot zone temperature and outdoor weather from a public building energy dataset such as ASHRAE or BDG2",3),("Predict hourly building energy use with gradient boosting on the public BDG2 meters and weather",9),("Train a reinforcement-learning HVAC controller in the BOPTEST or EnergyPlus simulator and compare comfort and energy with a rule-based schedule",19)],
"A36": [("Plot brake specific fuel consumption against load from a public engine test dataset",3),("Fit a Gaussian process to engine dynamometer data to map emissions against injection timing",9),("Use Bayesian optimisation on a neural surrogate of an engine map to find settings trading fuel use against NOx",18)],
"A37": [("Align two point clouds of a scanned part with ICP in Open3D and report the mean distance",4),("Compare a scanned part with its CAD model and colour the deviation map using Open3D",9),("Train a PointNet model to segment features on a public 3D CAD shape benchmark and extract flatness and position deviations",18)],
"A38": [("Open a public IFC building model with IfcOpenShell and count elements by type",3),("Detect geometric clashes between beams and ducts in a public IFC model and rank them by overlap volume",9),("Train a graph neural network to classify BIM element types from geometry and relations in public IFC models and generate a quantity take-off",18)],
"A39": [("Visualise before-and-after satellite tiles from the public xBD building damage dataset",3),("Train a U-Net to segment buildings and classify damage levels on the xBD dataset",9),("Build a change-detection pipeline on xBD with a Siamese network and evaluate damage-level F1 per disaster",18)],
"A40": [("Plot smartphone accelerometer z-axis traces over smooth and rough road segments from a public road surface dataset",3),("Classify potholes versus smooth road from accelerometer windows with a random forest",8),("Detect road damage in the public RDD2022 dashcam images with YOLO and map detections with GPS tags",17)],
"A41": [("Plot pressure and flow from the public Battle of the Leakage Detection Algorithms (BattLeDIM) data",3),("Detect leak events in BattLeDIM pressure time series with an autoencoder and report detection delay",9),("Localise leaks in a simulated EPANET network using pressure residuals and a graph neural network",18)],
"A42": [("Reconstruct a small scene from 30 overlapping photos with COLMAP or OpenDroneMap and view the point cloud",4),("Classify ground, vegetation and buildings in the public ISPRS or DALES aerial point-cloud data with a random forest",9),("Compute cut and fill volumes between two dated photogrammetry models and detect changes with a point-cloud segmentation network",19)],
"A43": [("Simulate a three-phase inverter in Python or Simulink and plot healthy and open-circuit phase currents",4),("Classify inverter switch open-circuit faults from simulated current waveforms with a 1D CNN",9),("Diagnose multiple faults and capacitor ageing in a simulated inverter and test with injected sensor noise",17)],
"A44": [("Plot a day of PV generation, load and tariff from public microgrid data and compute a rule-based battery schedule",3),("Train a DQN for battery dispatch on a simulated microgrid with real tariffs and compare it with a rule-based schedule",10),("Train a PPO energy management agent in CityLearn or a similar environment and compare it with model predictive control",19)],
"A45": [("Simulate an induction motor in Python and plot speed response to a step reference",4),("Train a neural network speed estimator from stator currents and voltages in simulation and compare it with a Luenberger observer",10),("Auto-tune a vector-control PI loop with Bayesian optimisation or reinforcement learning on a simulated drive with parameter drift",19)],
"A46": [("Run a load flow on the IEEE 14-bus system with pandapower and plot bus voltages",3),("Classify secure and insecure operating points on IEEE test systems with gradient boosting trained on simulated contingencies",9),("Train a neural model of the voltage stability margin from simulated PMU measurements and test generalisation to topology changes",18)],
"A47": [("Plot hourly charging sessions from a public EV charging dataset such as the Palo Alto or ACN-Data records",3),("Forecast charging demand per station with gradient boosting on public ACN-Data sessions",9),("Combine charging demand forecasts with a transformer-loading constraint and optimise charger placement on a sample feeder",18)],
"A48": [("Simulate a common-source amplifier in ngspice and plot gain against transistor width",4),("Fit a neural surrogate that predicts op-amp gain and bandwidth from sizing parameters from SPICE sweeps",10),("Optimise a two-stage op-amp to specification with Bayesian optimisation or RL against ngspice simulations and count simulations used",19)],
"A49": [("Parse a public ISPD or similar benchmark netlist and plot cell placement density",4),("Predict routing congestion maps from placement features with a CNN on open benchmark data",10),("Train a graph neural network to estimate net delay and wirelength from netlists and compare it with a half-perimeter wirelength estimate",19)],
"A50": [("Simulate a rectangular patch antenna in openEMS or a similar solver and plot S11 against frequency",4),("Train a neural surrogate that maps patch dimensions to resonant frequency from simulation sweeps",10),("Optimise a dual-band antenna geometry with Bayesian optimisation over a learned surrogate and verify it with a full-wave simulation",19)],
"A51": [("Visualise camera and LiDAR frames from the public KITTI dataset and project points to the image",4),("Implement a Kalman filter to fuse noisy GPS and IMU tracks from a public driving dataset",9),("Detect and track vehicles by fusing camera and LiDAR on the KITTI or nuScenes data with a pretrained 3D detector and a tracker",19)],
"A52": [("Compute spectrograms for clean and noisy speech clips from the public VoiceBank-DEMAND data",3),("Train a small U-Net to estimate spectral masks and denoise speech on VoiceBank-DEMAND",9),("Compare a spectral subtraction baseline with a deep denoiser using PESQ and STOI on held-out noises",16)],
"A53": [("Explore adsorption energy values in the public Open Catalyst or CatHub data and plot their distribution",4),("Predict adsorption energies from composition descriptors with gradient boosting on public catalysis data",10),("Train a graph neural network on a subset of the Open Catalyst dataset and rank candidate surfaces for a target reaction",19)],
"A54": [("Browse crystal structures and lattice parameters of simple compounds in the public Materials Project or COD data",4),("Predict formation energy from composition features with random forest on Materials Project data",9),("Train a crystal graph convolutional network on public data and rank candidate polymorphs by predicted energy",19)],
"A55": [("Simulate a pressure wave in a pipe with a simple water hammer script and plot pressure at two sensors",4),("Detect leaks in simulated pipeline pressure and flow series with an isolation forest and a threshold rule",9),("Localise leaks from the arrival time of negative pressure waves at two sensors and train a classifier to reject valve-closure false alarms",17)],
"A56": [("Solve a small crude blending problem as a linear program with SciPy",4),("Fit regression models of unit product yields on public process data and use them in a planning LP",10),("Build a weekly plan optimiser with mixed-integer constraints and a learned yield surrogate, and test it against price scenarios",19)],
"A57": [("Compute fingerprints for polymers in a public polymer property dataset and plot glass transition temperature",4),("Predict glass transition temperature from monomer SMILES with random forest on a public polymer dataset",9),("Train a graph neural network on a public polymer dataset to predict several properties and quantify prediction uncertainty",18)],
"A58": [("Collect a small set of public chemical incident investigation reports and count common causes by keyword",3),("Classify incident causes in public investigation report text with TF-IDF and logistic regression",9),("Build an embedding-based search that retrieves similar past incidents for a given HAZOP deviation and evaluate retrieval quality",17)],
"A59": [("Plot hourly PM2.5 readings from a public air quality monitoring dataset and mark exceedances",3),("Forecast next-day PM2.5 at a station with gradient boosting on public air quality and weather data",9),("Classify flame and smoke states in public industrial flare or fire video frames with a CNN and estimate a smoke index",17)],
"A60": [("Simulate a fed-batch fermentation with a Monod growth model and plot biomass and substrate",4),("Estimate biomass from simulated pH, dissolved oxygen and off-gas signals using PLS or a neural network",10),("Optimise a feeding profile for a simulated fed-batch bioreactor with Bayesian optimisation and an extended Kalman filter state estimator",19)],
"A61": [("Parse a sample of the public HDFS log dataset into templates with the Drain parser",3),("Detect anomalous log sequences in the public HDFS data with an LSTM or DeepLog-style model",9),("Compare log anomaly detectors on the public BGL dataset and add alert grouping for likely root cause",17)],
"A62": [("Scan a small public C code set for dangerous functions such as strcpy using regular expressions and count findings",3),("Train a classifier on function-level code embeddings using the public Devign or Juliet test data",10),("Train a graph neural network on code property graphs from a public vulnerability dataset and evaluate on unseen projects",19)],
"A63": [("Measure run time of a small benchmark under different gcc or LLVM optimisation flags and plot the results",3),("Predict the best optimisation flag set from static program features using a random forest on public benchmark runs",9),("Learn a performance model on LLVM IR from public benchmark programs and use it to autotune loop unrolling choices",18)],
"A64": [("Build a sorted array and a simple linear regression model to predict key position, then measure error",3),("Compare a learned index with a B-tree on a synthetic and a public key set for lookup speed and memory",10),("Train a cardinality estimator on queries over a public benchmark database such as IMDB with JOB queries and measure q-error",19)],
"A65": [("Extract MFCC and mel spectrogram features from LibriSpeech clips and plot them",3),("Fine-tune a pretrained wav2vec 2.0 model on a small LibriSpeech or Common Voice subset and measure word error rate",9),("Add a language model to a CTC recogniser and evaluate noise robustness on a public speech corpus",17)],
"A66": [("Explore class imbalance in the public Kaggle credit card fraud dataset and plot amounts for fraud and normal",3),("Train gradient boosting on the public credit card fraud data and compare precision-recall against logistic regression",8),("Build a fraud detector with graph features on a public transaction graph and calibrate the alert threshold for a review budget",16)],
"A67": [("Build a rule-based FAQ bot for a small set of college questions and measure answer accuracy by hand",3),("Train an intent classifier and slot filler on the public ATIS or SNIPS utterance data",9),("Build a retrieval-grounded chatbot over a public FAQ or documentation set and evaluate answer correctness and refusals",17)],
"A68": [("Plot CPU utilisation from a public cluster trace such as Google or Alibaba traces",3),("Forecast CPU demand of machines in a public cluster trace and test a predictive autoscaling rule",9),("Train a learned cache-replacement policy on public memory access traces and compare it with LRU",18)],
"A69": [("Simulate a sensor stream with spikes in Python and detect events with a rolling z-score",3),("Run a lightweight anomaly detector on MQTT sensor data in a Raspberry Pi style gateway and measure upload savings",9),("Train a federated learning model across several simulated sensor nodes on public activity or air quality data and compare it with centralised training",18)],
}

# Wording refinements (idempotent): description overrides so applications use the vocabulary students see in syllabi.
DESC = {
"A04": "A neural network learns from past simulations to predict fluid flow, heat transfer (conduction, convection) or stress fields in milliseconds instead of hours.",
"A05": "A live virtual copy of a machine or factory line fed by sensor data, used in industrial engineering and production planning to simulate, forecast and optimise throughput.",
"A06": "Robots and mechatronic systems, such as robot arms, learn to pick, place and assemble objects from camera input and trial feedback rather than hand-coded motions.",
"A09": "Models trained on past project records predict which construction projects will run late or over budget, supporting construction management and project planning.",
"A10": "Transportation engineering application: predicts vehicle volumes and congestion on roads and junctions from loop sensors and cameras, and adjusts signal timing to reduce delays.",
"A16": "Renewable energy systems: predicts output of solar farms and wind turbines from weather forecasts, sky images and turbine data.",
"A41": "Water supply and distribution systems: pressure sensors, flow meters and district metering data from urban water pipes show where water is being lost.",
"A49": "VLSI physical design: electronic design automation (EDA) tools place millions of cells on a chip and route wires between them under timing and congestion limits.",
"A68": "Operating systems and cloud schedulers allocate CPU, memory and storage among processes and virtual machines using fixed rules.",
}
def seeds(i):
    out = []
    for lvl, (title, days) in zip(("Beginner", "Intermediate", "Advanced"), [(x[0], x[1]) for x in S[i]]):
        out.append({"level": lvl, "title": title, "days": days})
    return out

have = {a["id"] for a in apps}
for t in NEW:
    if t[0] in have:
        continue
    i, n, br, d, w, du, te, ex, df = t
    apps.append({"id": i, "name": n, "branches": br, "description": d, "what_it_does": w, "data_used": du,
                 "technique": te, "example_use": ex, "difficulty": df, "concepts": [], "project_seeds": []})
for a in apps:
    if a["id"] in DESC: a["description"] = DESC[a["id"]]
    a["concepts"] = C[a["id"]]
    a["project_seeds"] = seeds(a["id"])
    assert len(a["concepts"]) == 5 and len(a["project_seeds"]) == 3
    assert 3 <= a["project_seeds"][0]["days"] <= 5 and 7 <= a["project_seeds"][1]["days"] <= 10 and 14 <= a["project_seeds"][2]["days"] <= 21, a["id"]
assert len({a["id"] for a in apps}) == len(apps)
p.write_text(json.dumps(apps, indent=1, ensure_ascii=False), encoding="utf-8")
print(len(apps), "apps;", sum(len(a["branches"]) >= 3 for a in apps), "bridge;", sum(len(a["branches"]) >= 2 for a in apps), "multi-branch")

