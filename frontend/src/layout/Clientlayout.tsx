// ClientLayout.tsx
import React from 'react'
import Sidebar from '../components/sidebar'
import { Outlet } from 'react-router-dom'
import '../styles/clientlayout.css'

export default function Clientlayout() {
     return (
          <div className="client-layout">
               <Sidebar/>

               <div className="main-content-wrapper">
                    <Outlet/>
               </div>
          </div>
     )
}