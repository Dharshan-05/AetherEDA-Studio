# 🌌 AetherEDA Studio

Welcome to **AetherEDA Studio** — an advanced, interactive Exploratory Data Analysis (EDA) and Machine Learning application built entirely with vanilla web technologies. It is designed to provide rapid, insightful, and visual data exploration right from your browser without requiring complex Python/R setups.

## 🚀 Features

AetherEDA Studio features 9 seamlessly integrated modules to take you from raw data to machine learning models in minutes:

- 📥 **Load Data**: Upload your own CSV files or choose from 5 pre-loaded datasets (Titanic, Wine Quality, Iris, California Housing, and E-commerce Behavior).
- 📋 **Table Inspector**: An interactive, paginated, and sortable data table that supports inline data editing and filtering.
- 🔧 **Data Refiner**: Clean your data with automated imputation (mean/median/mode), scaling (min-max/standard), one-hot encoding, and column dropping.
- 🔢 **Stat Profiler**: Instantly generate descriptive statistics (mean, median, variance, skewness) and frequency distributions for categorical and numeric variables.
- 📊 **Visual Explorer**: Generate dynamic visualizations (histograms, box plots, scatter plots, and bar charts) powered by Chart.js.
- 🌡️ **Correlation Heatmap**: Visualize feature relationships with an interactive correlation matrix.
- ⚡ **Target Influence**: Rank features by their predictive power relative to a target variable using correlation and mutual information.
- 🔮 **ML Modeler**: Train Linear and Logistic regression models directly in the browser using gradient descent. Visualize training loss, evaluate metrics (MSE, R², Accuracy, F1), and test predictions live with the Playground.
- 📝 **Executive Report**: Automatically generate a comprehensive, printable summary of your dataset's insights and model performance.

## 🛠️ Technology Stack

- **Frontend Core:** HTML5, CSS3 (Vanilla), JavaScript (ES6+ Modular architecture).
- **Visualization:** [Chart.js](https://www.chartjs.org/) for rendering high-quality charts and graphs.
- **Server:** Node.js (`server.js` acting as a lightweight static file server).
- **Testing:** Custom, high-fidelity live testing suite built with [Puppeteer](https://pptr.dev/).

## 💻 Running the Application Locally

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Dharshan-05/AetherEDA-Studio.git
   cd AetherEDA-Studio
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the local server:**
   ```bash
   node server.js
   ```

4. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 🧪 Automated Testing

AetherEDA Studio comes with an extensive, visible, end-to-end testing suite that interacts with every button and component in the application to ensure complete stability.

Run the full UI button checker (opens a visible Chrome browser and achieves a verified 100% test coverage score):
```bash
node test/check_all_buttons.js
```

## 🎨 UI & Aesthetics
- **Dynamic Themes:** Smoothly toggle between Dark Mode (default) and Light Mode.
- **Glassmorphism Design:** Modern, sleek interface utilizing translucent glass panels, neon accents, and smooth micro-animations.
- **Responsive Layout:** Adaptive sidebar navigation and fluid grid systems.

## 📄 License
This project is open-source and available under the [MIT License](LICENSE).
