import Router from "./router";
import AppProviders from "./providers";

function App() {
  return (
    <AppProviders>
      <Router />
    </AppProviders>
  );
}

export default App;