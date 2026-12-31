module ApplicationCable
  class Connection < ActionCable::Connection::Base
    identified_by :fleet_guest, :reading_companion

    def connect
      self.fleet_guest = cookies.encrypted[:fleet_guest]
      self.reading_companion = cookies.encrypted[:reading_companion]
      reject_unauthorized_connection if fleet_guest.blank? && reading_companion.blank?
    end
  end
end
