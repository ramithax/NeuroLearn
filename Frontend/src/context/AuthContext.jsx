import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(undefined)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('neurolearn_user')
    return savedUser ? JSON.parse(savedUser) : null
  })
  const [token, setToken] = useState(() => {
    return localStorage.getItem('neurolearn_token')
  })
  const [isLoading, setIsLoading] = useState(true)

  const saveAuthSession = (authData) => {
    setToken(authData.access_token)
    setUser(authData.user)
    localStorage.setItem('neurolearn_token', authData.access_token)
    localStorage.setItem('neurolearn_user', JSON.stringify(authData.user))
  }

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    localStorage.removeItem('neurolearn_token')
    localStorage.removeItem('neurolearn_user')
  }, [])

  const refreshUser = useCallback(async () => {
    const currentToken = localStorage.getItem('neurolearn_token')
    if (!currentToken) {
      setIsLoading(false)
      return
    }

    try {
      const userData = await api.get('/auth/me')
      setUser(userData)
      localStorage.setItem('neurolearn_user', JSON.stringify(userData))
    } catch {
      logout()
    } finally {
      setIsLoading(false)
    }
  }, [logout])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const register = async (credentials) => {
    const res = await api.post('/auth/register', credentials)
    saveAuthSession(res)
  }

  const login = async (credentials) => {
    const res = await api.post('/auth/login', credentials)
    saveAuthSession(res)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        register,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
