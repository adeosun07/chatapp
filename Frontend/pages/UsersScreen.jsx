// screens/UsersScreen.js
import React, { useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity, Button } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API = "https://neutral-wasp-calm.ngrok-free.app";

export default function UsersScreen({ navigation }) {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const unsub = navigation.addListener("focus", () => { fetchUsers(); });
    fetchUsers(); 
    return unsub;
  }, []);

  const fetchUsers = async () => {
    const token = await AsyncStorage.getItem("token");
    const res = await fetch(`${API}/users`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      setUsers(data);
    } else {
      alert("Could not load users");
    }
  };

  const startChat = async (otherUser) => {
    const token = await AsyncStorage.getItem("token");
    // create/get conversation
    const res = await fetch(`${API}/conversations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ other_user_id: otherUser.id }),
    });
    const conv = await res.json();
    navigation.navigate("Chat", { conversation: conv, otherUser });
  };

  const logout = async () => {
    await AsyncStorage.removeItem("token");
    navigation.replace("Login");
  };

  return (
    <View style={{ flex: 1 }}>
      <Button title="Logout" onPress={logout} />
      <FlatList
        data={users}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => startChat(item)} style={{ padding: 12, borderBottomWidth: 1 }}>
            <Text style={{ fontSize: 18 }}>{item.username}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
