import { Headset, CheckCircle } from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">

      <div className="bg-white p-10 rounded-2xl shadow-xl text-center">

        <Headset
          size={64}
          className="mx-auto text-blue-600 mb-5"
        />

        <h1 className="text-4xl font-bold text-slate-900">
          Support<span className="text-orange-500">Desk</span>
        </h1>

        <p className="text-gray-500 mt-3">
          Gestion des réclamations et tickets de support
        </p>

        <div className="flex items-center justify-center gap-2 mt-6 text-green-600">
          <CheckCircle size={24} />
          <span>React et Lucide fonctionnent correctement</span>
        </div>

      </div>

    </div>
  )
}

export default App