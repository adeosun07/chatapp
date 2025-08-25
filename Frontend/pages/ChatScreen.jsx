import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  Button,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { io } from "socket.io-client";

const API_WS = "https://neutral-wasp-calm.ngrok-free.app";

export default function ChatScreen({ route, navigation }) {
  const { conversation, otherUser } = route.params;
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typingByOther, setTypingByOther] = useState(false);
  const socketRef = useRef(null);
  const meRef = useRef(null);
  const flatListRef = useRef(null);

  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("userId");
      console.log(token);
      console.log(userId);
      if (!token) {
        navigation.replace("Login");
        return;
      }

      const res = await fetch(
        `${API_WS}/conversations/${conversation.id}/messages`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }

      const socket = io(API_WS, { auth: { token } });
      socketRef.current = socket;

      socket.on("connect", () => console.log("socket connected", socket.id));
      socket.on("message:new", (msg) => {
        if (msg.conversation_id === conversation.id) {
          setMessages((prev) => [...prev, msg]);
        }
      });
      socket.on("message:sent", (msg) => {
        if (msg.conversation_id === conversation.id) {
          setMessages((prev) => [...prev, msg]);
        }
      });
      socket.on("typing:start", (payload) => {
        if (
          payload.conversation_id === conversation.id &&
          payload.from_id === otherUser.id
        ) {
          setTypingByOther(true);
        }
      });
      socket.on("typing:stop", (payload) => {
        if (
          payload.conversation_id === conversation.id &&
          payload.from_id === otherUser.id
        ) {
          setTypingByOther(false);
        }
      });
      socket.on("message:read", (payload) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === payload.message_id ? { ...m, read_at: payload.read_at } : m
          )
        );
      });

      // decode token for my id
      meRef.current = parseInt(userId, 10);

      return () => {
        socket.disconnect();
      };
    })();
  }, []);

  // send message
  const sendMessage = () => {
    if (!text.trim()) return;
    const payload = {
      conversation_id: conversation.id,
      to_id: otherUser.id,
      content: text.trim(),
    };
    socketRef.current.emit("message:send", payload);
    setText("");
    socketRef.current.emit("typing:stop", {
      conversation_id: conversation.id,
      to_id: otherUser.id,
    });
  };

  // typing handlers
  let typingTimeout = useRef(null);
  const onChangeText = (val) => {
    setText(val);
    socketRef.current.emit("typing:start", {
      conversation_id: conversation.id,
      to_id: otherUser.id,
    });

    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      socketRef.current.emit("typing:stop", {
        conversation_id: conversation.id,
        to_id: otherUser.id,
      });
    }, 1000);
  };

  // mark messages as read
  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;
      const unread = messages.filter(
        (m) => m.sender_id === otherUser.id && !m.read_at
      );
      for (const m of unread) {
        socketRef.current.emit("message:read", {
          message_id: m.id,
          conversation_id: conversation.id,
          to_id: m.sender_id,
        });
      }
    })();
  }, [messages]);

  const renderItem = ({ item }) => {
    console.log("meRef.current", meRef.current);
    console.log("item sender", item.sender_id)
    const mine = item.sender_id === meRef.current;
    return (
      <View
        style={[
          styles.messageBubble,
          mine ? styles.myMessage : styles.theirMessage,
        ]}
      >
        <Text>{item.content}</Text>
        <Text style={styles.time}>
          {new Date(item.created_at).toLocaleTimeString()}
        </Text>
        {mine && item.read_at && (
          <Text style={styles.readReceipt}>Read</Text>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
      keyboardVerticalOffset={80}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 12 }}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: true })
        }
      />
      {typingByOther && (
        <Text style={{ marginLeft: 12 }}>{otherUser.username} is typing...</Text>
      )}
      <View style={styles.inputRow}>
        <TextInput
          placeholder="Message..."
          style={styles.input}
          value={text}
          onChangeText={onChangeText}
        />
        <TouchableOpacity style={styles.sendBtn} onPress={sendMessage}>
          <Text style={{ color: "#fff" }}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  messageBubble: {
    margin: 6,
    padding: 10,
    borderRadius: 15,
    maxWidth: "75%",
  },
  myMessage: {
    alignSelf: "flex-end",
    backgroundColor: "#5c883bff",
  },
  theirMessage: {
    alignSelf: "flex-start",
    backgroundColor: "#83f740ff",
  },
  time: { fontSize: 10, color: "#666", textAlign: "right" },
  readReceipt: { fontSize: 10, color: "#333" },
  inputRow: {
    flexDirection: "row",
    padding: 8,
    alignItems: "center",
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  sendBtn: {
    backgroundColor: "#007AFF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
  },
});
