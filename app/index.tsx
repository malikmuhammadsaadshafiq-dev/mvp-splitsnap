import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Modal,
  Linking,
  SafeAreaView,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Types
interface ReceiptItem {
  id: string;
  name: string;
  price: number;
  assignedTo: string[];
  quantity: number;
}

interface Person {
  id: string;
  name: string;
  color: string;
}

interface SplitHistory {
  id: string;
  date: string;
  restaurant: string;
  total: number;
  people: number;
  status: 'completed' | 'pending';
}

// Demo Data
const DEMO_RECEIPT_ITEMS: ReceiptItem[] = [
  { id: '1', name: 'Margherita Pizza', price: 18.99, assignedTo: [], quantity: 1 },
  { id: '2', name: 'Caesar Salad', price: 12.50, assignedTo: [], quantity: 1 },
  { id: '3', name: 'Chicken Wings', price: 15.99, assignedTo: [], quantity: 1 },
  { id: '4', name: 'Soda (x2)', price: 7.00, assignedTo: [], quantity: 2 },
  { id: '5', name: 'Garlic Bread', price: 6.50, assignedTo: [], quantity: 1 },
];

const DEMO_PEOPLE: Person[] = [
  { id: '1', name: 'Alice', color: '#FF6B6B' },
  { id: '2', name: 'Bob', color: '#4ECDC4' },
  { id: '3', name: 'Charlie', color: '#45B7D1' },
];

const DEMO_HISTORY: SplitHistory[] = [
  { id: '1', date: '2024-01-15', restaurant: 'Burger King', total: 45.50, people: 3, status: 'completed' },
  { id: '2', date: '2024-01-10', restaurant: 'Sushi Palace', total: 89.20, people: 4, status: 'pending' },
];

export default function SplitSnapApp() {
  // State Management
  const [activeTab, setActiveTab] = useState<'scan' | 'items' | 'people' | 'summary' | 'history'>('scan');
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [people, setPeople] = useState<Person[]>(DEMO_PEOPLE);
  const [history, setHistory] = useState<SplitHistory[]>(DEMO_HISTORY);
  const [isScanning, setIsScanning] = useState(false);
  const [taxRate, setTaxRate] = useState(8.5);
  const [tipRate, setTipRate] = useState(18);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [newPersonName, setNewPersonName] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [calculatingSplits, setCalculatingSplits] = useState(false);
  const [disputeSuggestion, setDisputeSuggestion] = useState<string | null>(null);

  // Derived calculations
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const taxAmount = subtotal * (taxRate / 100);
  const tipAmount = subtotal * (tipRate / 100);
  const grandTotal = subtotal + taxAmount + tipAmount;

  // Calculate individual splits
  const calculatePersonTotal = (personId: string) => {
    const personItems = items.filter(item => item.assignedTo.includes(personId));
    const personSubtotal = personItems.reduce((sum, item) => {
      const splitCount = item.assignedTo.length || 1;
      return sum + (item.price / splitCount);
    }, 0);
    
    const personTax = personSubtotal * (taxRate / 100);
    const personTip = personSubtotal * (tipRate / 100);
    
    return {
      subtotal: personSubtotal,
      tax: personTax,
      tip: personTip,
      total: personSubtotal + personTax + personTip,
    };
  };

  // Handlers
  const handleScanReceipt = () => {
    setIsScanning(true);
    // Simulate OCR processing
    setTimeout(() => {
      setItems(DEMO_RECEIPT_ITEMS);
      setIsScanning(false);
      setActiveTab('items');
      Alert.alert('Receipt Scanned!', 'Found 5 items. Assign them to people to split the bill.');
    }, 2000);
  };

  const handleAssignItem = (itemId: string, personId: string) => {
    setItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const isAssigned = item.assignedTo.includes(personId);
        if (isAssigned) {
          return { ...item, assignedTo: item.assignedTo.filter(id => id !== personId) };
        } else {
          return { ...item, assignedTo: [...item.assignedTo, personId] };
        }
      }
      return item;
    }));
  };

  const handleAddPerson = () => {
    if (newPersonName.trim()) {
      const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57', '#FF9FF3'];
      const newPerson: Person = {
        id: Date.now().toString(),
        name: newPersonName.trim(),
        color: colors[people.length % colors.length],
      };
      setPeople([...people, newPerson]);
      setNewPersonName('');
    }
  };

  const handleDeletePerson = (id: string) => {
    setPeople(people.filter(p => p.id !== id));
    // Remove assignments
    setItems(items.map(item => ({
      ...item,
      assignedTo: item.assignedTo.filter(pid => pid !== id)
    })));
  };

  const handleDeleteItem = (id: string) => {
    setItems(items.filter(item => item.id !== id));
  };

  const handleAddItem = () => {
    const newItem: ReceiptItem = {
      id: Date.now().toString(),
      name: 'New Item',
      price: 0,
      assignedTo: [],
      quantity: 1,
    };
    setItems([...items, newItem]);
  };

  const handleUpdateItem = (id: string, field: 'name' | 'price', value: string) => {
    setItems(items.map(item => {
      if (item.id === id) {
        return {
          ...item,
          [field]: field === 'price' ? parseFloat(value) || 0 : value,
        };
      }
      return item;
    }));
  };

  const handlePayment = async (app: 'venmo' | 'cashapp', amount: number, recipient: string) => {
    const url = app === 'venmo' 
      ? `venmo://paycharge?txn=pay&amount=${amount.toFixed(2)}&note=SplitSnap%20Bill`
      : `cashme://payment?amount=${amount.toFixed(2)}&note=SplitSnap`;
    
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('App Not Found', `Please install ${app === 'venmo' ? 'Venmo' : 'Cash App'}`);
      }
    } catch (error) {
      Alert.alert('Error', 'Could not open payment app');
    }
  };

  const generateDisputeResolution = () => {
    const unassigned = items.filter(item => item.assignedTo.length === 0);
    if (unassigned.length > 0) {
      setDisputeSuggestion(`There are ${unassigned.length} unassigned items. Consider splitting "${unassigned[0].name}" equally among all ${people.length} people (${(unassigned[0].price / people.length).toFixed(2)} each).`);
    } else {
      const maxPayer = people.reduce((max, person) => {
        const total = calculatePersonTotal(person.id).total;
        return total > max.total ? { person, total } : max;
      }, { person: people[0], total: 0 });
      
      setDisputeSuggestion(`${maxPayer.person.name} is paying the most (${maxPayer.total.toFixed(2)}). Consider having them pay the tip to balance the load, or redistribute shared items.`);
    }
    
    setTimeout(() => setDisputeSuggestion(null), 5000);
  };

  const saveToHistory = () => {
    const newEntry: SplitHistory = {
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      restaurant: 'Current Bill',
      total: grandTotal,
      people: people.length,
      status: 'pending',
    };
    setHistory([newEntry, ...history]);
    Alert.alert('Saved!', 'Bill has been saved to history.');
  };

  // Render Components
  const renderTabButton = (tab: typeof activeTab, icon: string, label: string) => (
    <TouchableOpacity
      style={[styles.tabButton, activeTab === tab && styles.activeTab]}
      onPress={() => setActiveTab(tab)}
    >
      <Ionicons 
        name={icon as any} 
        size={24} 
        color={activeTab === tab ? '#4ECDC4' : '#999'} 
      />
      <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderScanTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.cameraPreview}>
        <Ionicons name="receipt-outline" size={80} color="#ccc" />
        <Text style={styles.cameraText}>Camera Preview</Text>
        {isScanning && (
          <View style={styles.scanningOverlay}>
            <ActivityIndicator size="large" color="#4ECDC4" />
            <Text style={styles.scanningText}>Scanning receipt...</Text>
          </View>
        )}
      </View>
      
      <TouchableOpacity 
        style={styles.scanButton}
        onPress={handleScanReceipt}
        disabled={isScanning}
      >
        <Ionicons name="camera" size={24} color="white" />
        <Text style={styles.scanButtonText}>
          {isScanning ? 'Scanning...' : 'Scan Receipt'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.scanButton, styles.manualButton]}
        onPress={() => {
          setItems(DEMO_RECEIPT_ITEMS);
          setActiveTab('items');
        }}
      >
        <Ionicons name="create-outline" size={24} color="white" />
        <Text style={styles.scanButtonText}>Enter Manually</Text>
      </TouchableOpacity>
    </View>
  );

  const renderItemsTab = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Receipt Items</Text>
        <TouchableOpacity onPress={handleAddItem} style={styles.addButton}>
          <Ionicons name="add-circle" size={24} color="#4ECDC4" />
        </TouchableOpacity>
      </View>

      {items.length === 0 ? (
        <Text style={styles.emptyText}>No items yet. Scan a receipt or add manually.</Text>
      ) : (
        items.map((item) => (
          <View key={item.id} style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <TextInput
                style={styles.itemNameInput}
                value={item.name}
                onChangeText={(text) => handleUpdateItem(item.id, 'name', text)}
                placeholder="Item name"
              />
              <TouchableOpacity onPress={() => handleDeleteItem(item.id)}>
                <Ionicons name="trash-outline" size={20} color="#FF6B6B" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.itemDetails}>
              <TextInput
                style={styles.priceInput}
                value={item.price.toString()}
                onChangeText={(text) => handleUpdateItem(item.id, 'price', text)}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
              <Text style={styles.currency}>$</Text>
            </View>

            <View style={styles.assignmentRow}>
              <Text style={styles.assignedLabel}>
                {item.assignedTo.length === 0 
                  ? 'Unassigned' 
                  : `Split ${item.assignedTo.length > 1 ? 'between' : 'to'} ${item.assignedTo.map(id => people.find(p => p.id === id)?.name).join(', ')}`}
              </Text>
              <TouchableOpacity 
                style={styles.assignButton}
                onPress={() => {
                  setSelectedItem(item.id);
                  setShowAssignModal(true);
                }}
              >
                <Text style={styles.assignButtonText}>Assign</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}

      <View style={styles.totalsSection}>
        <View style={styles.inputRow}>
          <Text>Tax Rate:</Text>
          <TextInput
            style={styles.rateInput}
            value={taxRate.toString()}
            onChangeText={(text) => setTaxRate(parseFloat(text) || 0)}
            keyboardType="decimal-pad"
          />
          <Text>%</Text>
        </View>
        <View style={styles.inputRow}>
          <Text>Tip Rate:</Text>
          <TextInput
            style={styles.rateInput}
            value={tipRate.toString()}
            onChangeText={(text) => setTipRate(parseFloat(text) || 0)}
            keyboardType="decimal-pad"
          />
          <Text>%</Text>
        </View>
      </View>
    </ScrollView>
  );

  const renderPeopleTab = () => (
    <ScrollView style={styles.tabContent}>
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.personInput}
          value={newPersonName}
          onChangeText={setNewPersonName}
          placeholder="Enter name..."
          onSubmitEditing={handleAddPerson}
        />
        <TouchableOpacity style={styles.addPersonButton} onPress={handleAddPerson}>
          <Text style={styles.addPersonButtonText}>Add Person</Text>
        </TouchableOpacity>
      </View>

      {people.map((person) => (
        <View key={person.id} style={styles.personCard}>
          <View style={[styles.personAvatar, { backgroundColor: person.color }]}>
            <Text style={styles.personInitial}>{person.name[0]}</Text>
          </View>
          <Text style={styles.personName}>{person.name}</Text>
          <TouchableOpacity 
            onPress={() => handleDeletePerson(person.id)}
            style={styles.deleteButton}
          >
            <Ionicons name="close-circle" size={24} color="#FF6B6B" />
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );

  const renderSummaryTab = () => (
    <ScrollView style={styles.tabContent}>
      {calculatingSplits ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4ECDC4" />
          <Text>Calculating fair splits...</Text>
        </View>
      ) : (
        <>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Bill Summary</Text>
            <View style={styles.summaryRow}>
              <Text>Subtotal:</Text>
              <Text>${subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text>Tax ({taxRate}%):</Text>
              <Text>${taxAmount.toFixed(2)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text>Tip ({tipRate}%):</Text>
              <Text>${tipAmount.toFixed(2)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalText}>Total:</Text>
              <Text style={styles.totalAmount}>${grandTotal.toFixed(2)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Individual Splits</Text>
          {people.map((person) => {
            const split = calculatePersonTotal(person.id);
            return (
              <View key={person.id} style={styles.splitCard}>
                <View style={styles.splitHeader}>
                  <View style={[styles.personAvatar, { backgroundColor: person.color }]}>
                    <Text style={styles.personInitial}>{person.name[0]}</Text>
                  </View>
                  <Text style={styles.splitName}>{person.name}</Text>
                  <Text style={styles.splitAmount}>${split.total.toFixed(2)}</Text>
                </View>
                <View style={styles.splitDetails}>
                  <Text style={styles.splitDetailText}>Items: ${split.subtotal.toFixed(2)}</Text>
                  <Text style={styles.splitDetailText}>Tax: ${split.tax.toFixed(2)}</Text>
                  <Text style={styles.splitDetailText}>Tip: ${split.tip.toFixed(2)}</Text>
                </View>
                <View style={styles.paymentButtons}>
                  <TouchableOpacity 
                    style={[styles.paymentButton, styles.venmoButton]}
                    onPress={() => handlePayment('venmo', split.total, person.name)}
                  >
                    <Text style={styles.paymentButtonText}>Pay with Venmo</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.paymentButton, styles.cashappButton]}
                    onPress={() => handlePayment('cashapp', split.total, person.name)}
                  >
                    <Text style={styles.paymentButtonText}>Pay with Cash App</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}

          <TouchableOpacity 
            style={styles.disputeButton}
            onPress={generateDisputeResolution}
          >
            <Ionicons name="bulb-outline" size={20} color="white" />
            <Text style={styles.disputeButtonText}>Get Fair Split Suggestion</Text>
          </TouchableOpacity>

          {disputeSuggestion && (
            <View style={styles.suggestionBox}>
              <Text style={styles.suggestionText}>{disputeSuggestion}</Text>
            </View>
          )}

          <TouchableOpacity 
            style={styles.saveButton}
            onPress={saveToHistory}
          >
            <Text style={styles.saveButtonText}>Save to History</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );

  const renderHistoryTab = () => (
    <ScrollView style={styles.tabContent}>
      {history.length === 0 ? (
        <Text style={styles.emptyText}>No history yet.</Text>
      ) : (
        history.map((entry) => (
          <View key={entry.id} style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyDate}>{entry.date}</Text>
              <View style={[styles.statusBadge, entry.status === 'completed' ? styles.completedBadge : styles.pendingBadge]}>
                <Text style={styles.statusText}>{entry.status}</Text>
              </View>
            </View>
            <Text style={styles.historyRestaurant}>{entry.restaurant}</Text>
            <View style={styles.historyFooter}>
              <Text style={styles.historyPeople}>{entry.people} people</Text>
              <Text style={styles.historyTotal}>${entry.total.toFixed(2)}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>SplitSnap</Text>
        <Text style={styles.headerSubtitle}>Smart Receipt Splitting</Text>
      </View>

      <View style={styles.content}>
        {activeTab === 'scan' && renderScanTab()}
        {activeTab === 'items' && renderItemsTab()}
        {activeTab === 'people' && renderPeopleTab()}
        {activeTab === 'summary' && renderSummaryTab()}
        {activeTab === 'history' && renderHistoryTab()}
      </View>

      <View style={styles.tabBar}>
        {renderTabButton('scan', 'camera', 'Scan')}
        {renderTabButton('items', 'list', 'Items')}
        {renderTabButton('people', 'people', 'People')}
        {renderTabButton('summary', 'calculator', 'Split')}
        {renderTabButton('history', 'time', 'History')}
      </View>

      {/* Assignment Modal */}
      <Modal
        visible={showAssignModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAssignModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Assign Item</Text>
            <Text style={styles.modalSubtitle}>
              {items.find(i => i.id === selectedItem)?.name}
            </Text>
            
            {people.map((person) => {
              const item = items.find(i => i.id === selectedItem);
              const isAssigned = item?.assignedTo.includes(person.id);
              
              return (
                <TouchableOpacity
                  key={person.id}
                  style={[styles.modalItem, isAssigned && styles.modalItemSelected]}
                  onPress={() => {
                    if (selectedItem) {
                      handleAssignItem(selectedItem, person.id);
                    }
                  }}
                >
                  <View style={[styles.personAvatar, { backgroundColor: person.color }]}>
                    <Text style={styles.personInitial}>{person.name[0]}</Text>
                  </View>
                  <Text style={styles.modalItemText}>{person.name}</Text>
                  {isAssigned && (
                    <Ionicons name="checkmark-circle" size={24} color="#4ECDC4" />
                  )}
                </TouchableOpacity>
              );
            })}
            
            <TouchableOpacity 
              style={styles.closeModalButton}
              onPress={() => setShowAssignModal(false)}
            >
              <Text style={styles.closeModalText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#4ECDC4',
    padding: 20,
    paddingTop: 60,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingBottom: 20,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  activeTab: {
    borderTopWidth: 2,
    borderTopColor: '#4ECDC4',
  },
  tabText: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  activeTabText: {
    color: '#4ECDC4',
    fontWeight: '600',
  },
  tabContent: {
    flex: 1,
    padding: 16,
  },
  cameraPreview: {
    height: 400,
    backgroundColor: '#2c3e50',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    overflow: 'hidden',
  },
  cameraText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16,
  },
  scanningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanningText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16,
  },
  scanButton: {
    backgroundColor: '#4ECDC4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  manualButton: {
    backgroundColor: '#45B7D1',
  },
  scanButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2c3e50',
    marginBottom: 12,
  },
  addButton: {
    padding: 4,
  },
  itemCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemNameInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    padding: 0,
  },
  itemDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  priceInput: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4ECDC4',
    minWidth: 60,
  },
  currency: {
    fontSize: 18,
    color: '#4ECDC4',
    marginLeft: 2,
  },
  assignmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  assignedLabel: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  assignButton: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  assignButtonText: {
    color: '#4ECDC4',
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  personInput: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  addPersonButton: {
    backgroundColor: '#4ECDC4',
    paddingHorizontal: 20,
    borderRadius: 8,
    justifyContent: 'center',
  },
  addPersonButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  personAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  personInitial: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  personName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    padding: 4,
  },
  totalsSection: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  rateInput: {
    width: 60,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 6,
    padding: 8,
    marginHorizontal: 8,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#2c3e50',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  totalRow: {
    borderTopWidth: 2,
    borderTopColor: '#f0f0f0',
    paddingTop: 8,
    marginTop: 8,
  },
  totalText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#4ECDC4',
  },
  splitCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  splitName: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 12,
  },
  splitAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4ECDC4',
  },
  splitDetails: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  splitDetailText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  paymentButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  venmoButton: {
    backgroundColor: '#008CFF',
  },
  cashappButton: {
    backgroundColor: '#00D632',
  },
  paymentButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 12,
  },
  disputeButton: {
    backgroundColor: '#FF9F43',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    marginVertical: 16,
  },
  disputeButtonText: {
    color: 'white',
    fontWeight: '600',
    marginLeft: 8,
  },
  suggestionBox: {
    backgroundColor: '#FFF3E0',
    borderLeftWidth: 4,
    borderLeftColor: '#FF9F43',
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },
  suggestionText: {
    color: '#E65100',
    fontSize: 14,
    lineHeight: 20,
  },
  saveButton: {
    backgroundColor: '#2c3e50',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 40,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  historyCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  historyDate: {
    color: '#666',
    fontSize: 14,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  completedBadge: {
    backgroundColor: '#D4EDDA',
  },
  pendingBadge: {
    backgroundColor: '#FFF3CD',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  historyRestaurant: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  historyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyPeople: {
    color: '#666',
    fontSize: 14,
  },
  historyTotal: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4ECDC4',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    marginTop: 40,
    fontSize: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#f8f9fa',
  },
  modalItemSelected: {
    backgroundColor: '#E8F8F5',
    borderWidth: 1,
    borderColor: '#4ECDC4',
  },
  modalItemText: {
    flex: 1,
    fontSize: 16,
    marginLeft: 12,
  },
  closeModalButton: {
    backgroundColor: '#4ECDC4',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  closeModalText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
