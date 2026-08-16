import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { SAMPLE_DATA } from '../../data/heat-map-data';

export default function HeatMap({ mode }: { mode: 'risk' | 'opportunity' }) {
  const [dataLevel, setDataLevel] = useState<'world' | 'country' | 'state' | 'city'>('world');
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);

  const getColor = useCallback((score: number) => {
    if (mode === 'risk') {
      if (score >= 80) return '#820401';
      if (score >= 60) return '#DE542C';
      if (score >= 30) return '#EE9A2A';
      return '#E7E34E';
    } else {
      if (score >= 80) return '#005000';
      if (score >= 60) return '#007601';
      if (score >= 30) return '#00a000';
      return '#a6f601';
    }
  }, [mode]);

  const getFilteredData = useCallback(() => {
    if (dataLevel === 'world') {
      return SAMPLE_DATA.countries.map(country => ({
        name: country.name,
        coordinates: country.capital.coordinates as [number, number],
        newsCount: country.newsCount,
        avgScore: country.avgScore,
        type: 'country' as const,
        id: country.name,
      }));
    } else if (dataLevel === 'country' && selectedCountry) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      return country?.states.map(state => ({
        name: state.name,
        coordinates: state.capital.coordinates as [number, number],
        newsCount: state.newsCount,
        avgScore: state.avgScore,
        type: 'state' as const,
        id: state.name,
      })) || [];
    } else if (dataLevel === 'state' && selectedState) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      const state = country?.states.find(s => s.name === selectedState);
      return state?.cities.map(city => ({
        name: city.name,
        coordinates: city.coordinates as [number, number],
        newsCount: city.newsCount,
        avgScore: city.avgScore,
        type: 'city' as const,
        id: city.name,
      })) || [];
    }
    return [];
  }, [dataLevel, selectedCountry, selectedState]);

  const filteredData = useMemo(getFilteredData, [getFilteredData]);

  const handleRegionChangeComplete = (region: any) => {
    // Zoom approximation in react-native-maps based on latitudeDelta
    const zoom = Math.log2(360 / region.latitudeDelta);
    
    const newLevel = zoom < 5 ? 'world' : zoom < 8 ? 'country' : 'state';
    setDataLevel(newLevel);

    if (newLevel === 'country') {
      const country = SAMPLE_DATA.countries.find(c =>
        Math.abs(c.capital.coordinates[0] - region.latitude) < 5 &&
        Math.abs(c.capital.coordinates[1] - region.longitude) < 5
      );
      if (country) setSelectedCountry(country.name);
    } else if (newLevel === 'state' && selectedCountry) {
      const country = SAMPLE_DATA.countries.find(c => c.name === selectedCountry);
      const state = country?.states.find(s =>
        Math.abs(s.capital.coordinates[0] - region.latitude) < 2 &&
        Math.abs(s.capital.coordinates[1] - region.longitude) < 2
      );
      if (state) setSelectedState(state.name);
    }
  };

  const handleMarkerClick = (location: any) => {
    setSelectedLocation(location);
    setModalOpen(true);
  };

  return (
    <View style={styles.container}>
      <MapView
        provider={PROVIDER_DEFAULT}
        style={styles.map}
        initialRegion={{
          latitude: 20,
          longitude: 0,
          latitudeDelta: 60,
          longitudeDelta: 60,
        }}
        onRegionChangeComplete={handleRegionChangeComplete}
      >
        {filteredData.map((location) => {
          const color = getColor(location.avgScore);
          return (
            <Marker
              key={`${location.id}-${dataLevel}`}
              coordinate={{
                latitude: location.coordinates[0],
                longitude: location.coordinates[1]
              }}
              onPress={() => handleMarkerClick(location)}
            >
              <View style={[styles.markerContainer, { borderColor: color }]}>
                <Text style={styles.markerText}>{location.newsCount}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>

      <Modal visible={modalOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedLocation && (
              <>
                <Text style={styles.modalTitle}>{selectedLocation.name}</Text>
                <Text style={styles.modalText}>Type: {selectedLocation.type}</Text>
                <Text style={styles.modalText}>Avg Score: {selectedLocation.avgScore}</Text>
                <Text style={styles.modalText}>Events Count: {selectedLocation.newsCount}</Text>
              </>
            )}
            <TouchableOpacity onPress={() => setModalOpen(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    height: 400,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  markerContainer: {
    backgroundColor: 'white',
    borderWidth: 3,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4,
  },
  markerText: {
    fontWeight: 'bold',
    color: '#1a1a1a',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  modalText: {
    fontSize: 14,
    marginBottom: 5,
    color: '#4b5563',
  },
  closeBtn: {
    marginTop: 20,
    backgroundColor: '#3b82f6',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: {
    color: 'white',
    fontWeight: 'bold',
  }
});
