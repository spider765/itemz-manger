# app/controllers/scan_controller.rb
class ScanController < ApplicationController
  before_action :authenticate_user!

  # GET /scan  — scan history for the current user's items only
  
  def index
    @scans = Scan.joins(:good)
                 .where(goods: { user_id: current_user.id })
                 .includes(:good)
                 .order(scanned_at: :desc)
                 .limit(200)
  end
  # GET /scan/:id/qrcode  — printable QR code for one of your items
  def qrcode
    @good = current_user.goods.find(params[:id])
    @qr_code_svg = @good.generate_qr_code.as_svg(
      offset: 0,
      color: "000",
      shape_rendering: "crispEdges",
      module_size: 6,
      standalone: true
    )
  end
end