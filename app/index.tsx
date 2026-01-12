import { Buffer } from "buffer";
import { useState } from "react";
import {
  Alert,
  FlatList,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BleManager, Device } from "react-native-ble-plx";
const manager = new BleManager();
const SERVICE_UUID = "12345678-1234-1234-1234-123456789abc";
const CHAR_UUID = "87654321-4321-4321-4321-cba987654321";

export default function IndexScreen() {
  const [isScanning, setIsScanning] = useState(false);
  const [devices, setDevices] = useState<any[]>([]);

  const requestPermissions = async () => {
    if (Platform.OS === "ios") {
      return true;
    }
    if (Platform.OS === "android") {
      const apiLevel = parseInt(Platform.Version.toString(), 10);
      if (apiLevel < 31) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          return true;
        } else {
          Alert.alert(
            "Permission Denied",
            "Location permission is required for BLE scanning."
          );
          return false;
        }
      }
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      ]);
      const scanGranted =
        results["android.permission.BLUETOOTH_SCAN"] ===
        PermissionsAndroid.RESULTS.GRANTED;
      const connectGranted =
        results["android.permission.BLUETOOTH_CONNECT"] ===
        PermissionsAndroid.RESULTS.GRANTED;

      if (scanGranted && connectGranted) {
        return true;
      } else {
        Alert.alert(
          "Permission Denied",
          "Bluetooth Scan/Connect permissions are required."
        );
        return false;
      }
    }
    Alert.alert("Error", "Unknown platform. Cannot request permissions.");
    return false;
  };

  const scanFunction = () => {
    if (isScanning) {
      Alert.alert("Already scanning");
      return;
    }

    setDevices([]);
    setIsScanning(true);
    Alert.alert("Scanning started");

    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        Alert.alert(error.message);
        setIsScanning(false);
        manager.stopDeviceScan();
        return;
      }

      if (device) {
        setDevices((prev) => {
          const exists = prev.some((d) => d.id === device.id);
          if (exists) return prev;
          return [...prev, device]; // STORE FULL DEVICE
        });

        console.log("Found device:", device.id, device.name);
      }
    });
  };

  const connectAndSendHi = async (device: Device) => {
    try {
      manager.stopDeviceScan();
      setIsScanning(false);

      console.log("👉 Connecting to", device.id);

      const connectedDevice = await manager.connectToDevice(device.id);
      console.log("✅ Connected");

      await connectedDevice.discoverAllServicesAndCharacteristics();
      console.log("✅ Services discovered");

      const base64Msg = Buffer.from("hi").toString("base64");

      await connectedDevice.writeCharacteristicWithResponseForService(
        SERVICE_UUID,
        CHAR_UUID,
        base64Msg
      );

      console.log("✅ HI SENT");
      Alert.alert("Success", "Sent: hi");
    } catch (e: any) {
      console.log("❌ Error:", e);
      Alert.alert("Error", e.message || "Failed to send");
    }
  };

  const stopScan = () => {
    setTimeout(() => {
      manager.stopDeviceScan();
      setIsScanning(false);
      Alert.alert("Scan Stopped");
      console.log("Scan stopped after 10s");
    }, 10000);
  };

  const onScanPress = async () => {
    const allowed = await requestPermissions();
    if (allowed) {
      scanFunction();
      stopScan();
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>BLE Scanner</Text>

      <TouchableOpacity
        disabled={isScanning}
        onPress={onScanPress}
        style={{
          marginBottom: 20,
          padding: 15,
          borderRadius: 10,
          backgroundColor: isScanning ? "gray" : "#3B82F6",
          opacity: isScanning ? 0.5 : 1,
        }}
      >
        <Text style={{ color: "white", fontSize: 18 }}>
          {isScanning ? "Scanning..." : "Scan"}
        </Text>
      </TouchableOpacity>

      <View style={styles.resultsBox}>
        {devices.length === 0 ? (
          <Text style={styles.placeholder}>No devices yet</Text>
        ) : (
          <FlatList
            data={devices}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Text style={styles.deviceItem}>{item.name}</Text>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },

  title: {
    fontSize: 30,
    fontWeight: "700",
    marginBottom: 40,
  },

  scanBtn: {
    width: "80%",
    paddingVertical: 15,
    backgroundColor: "#007AFF",
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 30,
  },

  scanText: {
    color: "white",
    fontSize: 18,
    fontWeight: "600",
  },

  resultsBox: {
    width: "90%",
    height: 250,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  placeholder: {
    color: "#555",
    fontSize: 16,
  },

  deviceItem: {
    fontSize: 16,
    padding: 12,
    backgroundColor: "#f2f2f2",
    borderRadius: 8,
    marginBottom: 10,
  },
});
